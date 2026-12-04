// @vitest-environment node
import type { IncomingMessage, ServerResponse } from 'node:http'
import { Readable } from 'node:stream'
import { describe, expect, it, vi } from 'vitest'
import { DiagramSaveEndpoint } from '../../../../src/shared/server/DiagramSaveEndpoint'
import type { PublicDiagramFiles } from '../../../../src/shared/server/PublicDiagramFiles'

interface FakeRequest {
  method?: string
  url?: string
  body?: string
  headers?: Record<string, string>
  remoteAddress?: string
}

function request({ method = 'POST', url = '/__diagram-js/save', body = '', headers = {}, remoteAddress = '127.0.0.1' }: FakeRequest): IncomingMessage {
  return Object.assign(Readable.from([Buffer.from(body)]), {
    method,
    url,
    headers: { 'content-type': 'application/json', host: 'localhost:3030', ...headers },
    socket: { remoteAddress },
  }) as unknown as IncomingMessage
}

function response() {
  const reply = { status: 0, body: null as unknown, headers: {} as Record<string, string> }
  const fake = {
    set statusCode(status: number) { reply.status = status },
    setHeader: (name: string, value: string) => { reply.headers[name] = value },
    end: (text: string) => { reply.body = JSON.parse(text) },
  }
  return { fake: fake as unknown as ServerResponse, reply }
}

function fakeFiles() {
  return {
    write: vi.fn().mockResolvedValue({ status: 200, body: { hash: 'abc' } }),
    exists: vi.fn(async (path: string) => path === '/newsletter.bpmn'),
  }
}

const SAVE = JSON.stringify({ path: '/newsletter.bpmn', source: '<x/>', baseHash: 'h', force: false })

describe('DiagramSaveEndpoint', () => {
  it('passes other requests on', async () => {
    const endpoint = new DiagramSaveEndpoint(fakeFiles() as unknown as PublicDiagramFiles)
    const next = vi.fn()

    await endpoint.handle(request({ url: '/newsletter.bpmn', method: 'GET' }), response().fake, next)

    expect(next).toHaveBeenCalledOnce()
  })

  it('writes a save request from this machine', async () => {
    const files = fakeFiles()
    const { fake, reply } = response()

    await new DiagramSaveEndpoint(files as unknown as PublicDiagramFiles).handle(request({ body: SAVE }), fake, vi.fn())

    expect(files.write).toHaveBeenCalledWith({ path: '/newsletter.bpmn', source: '<x/>', baseHash: 'h', force: false })
    expect(reply).toMatchObject({ status: 200, body: { hash: 'abc' } })
  })

  it('answers under the deck base', async () => {
    const files = fakeFiles()
    const { fake, reply } = response()

    await new DiagramSaveEndpoint(files as unknown as PublicDiagramFiles, '/deck/').handle(request({ url: '/deck/__diagram-js/save', body: SAVE }), fake, vi.fn())

    expect(reply.status).toBe(200)
  })

  it.each([
    ['another machine', { remoteAddress: '192.168.1.20' }],
    ['another machine behind a local proxy', { headers: { 'x-forwarded-for': '192.168.1.20' } }],
    ['another site', { headers: { origin: 'https://evil.example' } }],
    ['a site rebound to this machine (DNS rebinding)', { headers: { host: 'evil.example:3030', origin: 'http://evil.example:3030' } }],
  ])('refuses a write from %s', async (_, fakeRequest: FakeRequest) => {
    const files = fakeFiles()
    const { fake, reply } = response()

    await new DiagramSaveEndpoint(files as unknown as PublicDiagramFiles).handle(request({ body: SAVE, ...fakeRequest }), fake, vi.fn())

    expect(reply.status).toBe(403)
    expect(files.write).not.toHaveBeenCalled()
  })

  it.each(['localhost:3030', '127.0.0.1:3030', '[::1]:3030', 'deck.localhost'])('accepts a write addressed to %s', async (host) => {
    const { fake, reply } = response()

    await new DiagramSaveEndpoint(fakeFiles() as unknown as PublicDiagramFiles)
      .handle(request({ body: SAVE, headers: { host, origin: `http://${host}` } }), fake, vi.fn())

    expect(reply.status).toBe(200)
  })

  it('accepts other machines when the deck allows them', async () => {
    const files = fakeFiles()
    const { fake, reply } = response()

    await new DiagramSaveEndpoint(files as unknown as PublicDiagramFiles, '/', { allowRemote: true })
      .handle(request({ body: SAVE, remoteAddress: '192.168.1.20' }), fake, vi.fn())

    expect(reply.status).toBe(200)
  })

  it('answers the probe: writable from this machine', async () => {
    const { fake, reply } = response()

    await new DiagramSaveEndpoint(fakeFiles() as unknown as PublicDiagramFiles)
      .handle(request({ method: 'GET' }), fake, vi.fn())

    expect(reply).toMatchObject({ status: 200, body: { writable: true } })
  })

  it('tells this machine whether a file exists', async () => {
    const files = fakeFiles()
    const exists = async (path: string, remoteAddress = '127.0.0.1') => {
      const { fake, reply } = response()
      await new DiagramSaveEndpoint(files as unknown as PublicDiagramFiles)
        .handle(request({ method: 'GET', url: `/__diagram-js/save?path=${encodeURIComponent(path)}`, remoteAddress }), fake, vi.fn())
      return reply.body
    }

    expect(await exists('/newsletter.bpmn')).toEqual({ writable: true, exists: true })
    expect(await exists('/other.bpmn')).toEqual({ writable: true, exists: false })
    expect(await exists('/newsletter.bpmn', '10.0.0.5')).toEqual({ writable: false, exists: false })
  })

  it('answers the probe from another machine as not writable', async () => {
    const { fake, reply } = response()

    await new DiagramSaveEndpoint(fakeFiles() as unknown as PublicDiagramFiles)
      .handle(request({ method: 'GET', remoteAddress: '10.0.0.5' }), fake, vi.fn())

    expect(reply).toMatchObject({ status: 200, body: { writable: false } })
  })

  it('refuses a body larger than 5 MB', async () => {
    const files = fakeFiles()
    const { fake, reply } = response()

    await new DiagramSaveEndpoint(files as unknown as PublicDiagramFiles).handle(request({ body: 'x'.repeat(5 * 1024 * 1024 + 1) }), fake, vi.fn())

    expect(reply.status).toBe(413)
    expect(files.write).not.toHaveBeenCalled()
  })

  it.each([
    ['not JSON', { headers: { 'content-type': 'text/plain' } }],
    ['malformed JSON', { body: '{"path":' }],
    ['no path', { body: JSON.stringify({ source: '<x/>' }) }],
  ])('refuses a request with %s', async (_, fakeRequest: FakeRequest) => {
    const files = fakeFiles()
    const { fake, reply } = response()

    await new DiagramSaveEndpoint(files as unknown as PublicDiagramFiles).handle(request({ body: SAVE, ...fakeRequest }), fake, vi.fn())

    expect(reply.status).toBe(400)
    expect(files.write).not.toHaveBeenCalled()
  })

  it('is a dev-server plugin only', () => {
    expect(DiagramSaveEndpoint.plugin()).toMatchObject({ apply: 'serve', configureServer: expect.any(Function) })
  })
})
