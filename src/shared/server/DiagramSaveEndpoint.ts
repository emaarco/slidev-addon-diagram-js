import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { DECK_SAVE_ROUTE, type DeckFileStatus, type DeckSaveRequest } from '../lib/deckSave.ts'
import { PublicDiagramFiles } from './PublicDiagramFiles.ts'

const MAX_BODY_BYTES = 5 * 1024 * 1024
const LOOPBACK_ADDRESSES = ['127.0.0.1', '::1', '::ffff:127.0.0.1']
// Host names that always resolve to this machine: a page on another site that rebinds its own name to 127.0.0.1
// (DNS rebinding) still sends its own name as Host, and it cannot get one of these.
const LOOPBACK_HOST = /^(localhost|127\.0\.0\.1|\[::1\]|[a-z0-9.-]+\.localhost)(:\d+)?$/i

export interface DiagramSaveEndpointOptions {
  // Lets other machines write too (`slidev --remote`). Off: a shared screen must not let the audience write the repo.
  readonly allowRemote?: boolean
}

/**
 * The dev-server side of Save (`save` prop): `GET` tells the modeler whether this browser may write (and whether a file
 * exists), `POST` writes a
 * diagram into public/. Only `slidev dev` has it: the plugin only configures the dev server.
 */
export class DiagramSaveEndpoint {
  constructor(
    private readonly files: PublicDiagramFiles,
    private readonly base = '/',
    private readonly options: DiagramSaveEndpointOptions = {},
  ) {}

  static plugin(options: DiagramSaveEndpointOptions = {}): Plugin {
    return {
      name: 'slidev-addon-diagram-js:save',
      apply: 'serve',
      configureServer(server) {
        const { publicDir, base } = server.config
        if (!publicDir) return
        const endpoint = new DiagramSaveEndpoint(new PublicDiagramFiles(publicDir, base), base, options)
        server.middlewares.use((request, response, next) => {
          endpoint.handle(request, response, next).catch(next)
        })
      },
    }
  }

  async handle(request: IncomingMessage, response: ServerResponse, next: () => void): Promise<void> {
    const url = new URL(request.url ?? '/', 'http://deck')
    if (url.pathname !== `${this.base}${DECK_SAVE_ROUTE}`) return next()
    const trusted = this.isFromThisMachine(request)

    if (request.method === 'GET') {
      const path = url.searchParams.get('path')
      const status: DeckFileStatus = { writable: trusted, exists: trusted && !!path && await this.files.exists(path) }
      return DiagramSaveEndpoint.reply(response, 200, status)
    }
    if (request.method !== 'POST') return DiagramSaveEndpoint.reply(response, 405, { message: 'use GET or POST' })
    if (!trusted) {
      return DiagramSaveEndpoint.reply(response, 403, { message: 'the dev server only saves from the machine it runs on' })
    }
    if (!this.isSameOrigin(request)) return DiagramSaveEndpoint.reply(response, 403, { message: 'the request comes from another site' })
    // JSON only: a form on another site cannot send it without a CORS preflight, which this endpoint never answers.
    if (!request.headers['content-type']?.startsWith('application/json')) {
      return DiagramSaveEndpoint.reply(response, 400, { message: 'send JSON' })
    }

    const body = await DiagramSaveEndpoint.readBody(request)
    if (body === null) return DiagramSaveEndpoint.reply(response, 413, { message: 'the file is larger than 5 MB' })
    const saveRequest = DiagramSaveEndpoint.parse(body)
    if (!saveRequest) return DiagramSaveEndpoint.reply(response, 400, { message: 'the request is not a save request' })
    const result = await this.files.write(saveRequest)
    DiagramSaveEndpoint.reply(response, result.status, result.body)
  }

  // Loopback only, also behind a local proxy (portless): a forwarded client must be loopback too, so a tunnel is not.
  // The request must also be addressed to a loopback name, so a rebound site cannot write.
  private isFromThisMachine(request: IncomingMessage): boolean {
    if (this.options.allowRemote) return true
    const forwarded = String(request.headers['x-forwarded-for'] ?? '').split(',').map(address => address.trim()).filter(Boolean)
    const clientIsLoopback = [request.socket.remoteAddress ?? '', ...forwarded].every(address => LOOPBACK_ADDRESSES.includes(address))
    return clientIsLoopback && LOOPBACK_HOST.test(request.headers.host ?? '')
  }

  private isSameOrigin(request: IncomingMessage): boolean {
    const origin = request.headers.origin
    if (!origin) return true
    try {
      return new URL(origin).host === request.headers.host
    } catch {
      return false
    }
  }

  // The body as text, or null once it passes the size cap.
  private static async readBody(request: IncomingMessage): Promise<string | null> {
    const chunks: Buffer[] = []
    let size = 0
    for await (const chunk of request) {
      size += (chunk as Buffer).length
      if (size > MAX_BODY_BYTES) return null
      chunks.push(chunk as Buffer)
    }
    return Buffer.concat(chunks).toString('utf8')
  }

  private static parse(body: string): DeckSaveRequest | null {
    try {
      const { path, source, baseHash, force } = JSON.parse(body)
      if (typeof path !== 'string' || typeof source !== 'string') return null
      return { path, source, baseHash: typeof baseHash === 'string' ? baseHash : null, force: force === true }
    } catch {
      return null
    }
  }

  private static reply(response: ServerResponse, status: number, body: object): void {
    response.statusCode = status
    response.setHeader('Content-Type', 'application/json')
    response.setHeader('Cache-Control', 'no-store')
    response.end(JSON.stringify(body))
  }
}
