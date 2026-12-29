import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'

const CONTENT_TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }

/**
 * A built deck on a free local port. A slide's path gets index.html, a missing file a 404: `slidev preview` and
 * `vite preview` answer it with index.html, which a text notation could read as a diagram.
 */
export class ServedDeck {
  #server

  constructor(server) {
    this.#server = server
  }

  static async start(distDir) {
    const server = createServer(async (request, response) => {
      const { pathname } = new URL(request.url, 'http://localhost')
      const file = extname(pathname) ? decodeURIComponent(pathname) : '/index.html'
      try {
        const body = await readFile(join(distDir, file))
        response.setHeader('Content-Type', CONTENT_TYPES[extname(file)] ?? 'application/octet-stream').end(body)
      } catch {
        response.writeHead(404).end()
      }
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    return new ServedDeck(server)
  }

  get origin() {
    return `http://127.0.0.1:${this.#server.address().port}`
  }

  // Slidev's print view mounts this slide only: the normal view also mounts its neighbours, whose errors would count here.
  urlOf(slideNumber) {
    return `${this.origin}/${slideNumber}?print=clicks&range=${slideNumber}&clicks=0`
  }

  async close() {
    this.#server.close()
    this.#server.closeAllConnections()
    await once(this.#server, 'close')
  }
}
