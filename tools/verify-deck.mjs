// Runs @miragon/slidev-validator with its rendered rules against the example deck.
//
// The validator reads its slides from deck/slides.md (which imports example.md) and, without a server on its port,
// starts `slidev deck/slides.md`. That deck would have deck/ as its root: no addon components, no public/, no setup/.
// So this script starts `slidev example.md` on a free port itself and lets the validator reuse it.
// Arguments go to the validator: `npm run verify -- --pages 4-6`.
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'

const SERVER_TIMEOUT_MS = 120_000

const port = await freePort()
// `slidev` and `slidev-validator` come from node_modules/.bin, which `npm run` puts on the PATH.
const slidev = spawn('slidev', ['example.md', '--port', String(port)], { stdio: ['ignore', 'ignore', 'inherit'] })
const slidevFailed = new Promise((_, reject) => {
  slidev.on('error', reject)
  slidev.on('exit', (code, signal) => reject(new Error(`slidev exited (${signal ?? code})`)))
})
slidevFailed.catch(() => {}) // read only while waiting for the server; the kill at the end rejects it too
let exitCode = 1
try {
  await Promise.race([waitForServer(`http://localhost:${port}`), slidevFailed])
  exitCode = await run('slidev-validator', ['--rendered', '--port', String(port), ...process.argv.slice(2)])
} finally {
  slidev.kill('SIGTERM')
}
process.exit(exitCode)

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(0, 'localhost', () => {
      const { port } = server.address()
      server.close(() => resolve(port))
    })
  })
}

async function waitForServer(url) {
  const deadline = Date.now() + SERVER_TIMEOUT_MS
  while (Date.now() < deadline) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      // not up yet
    }
    await new Promise(resolve => setTimeout(resolve, 500))
  }
  throw new Error(`slidev did not answer at ${url} within ${SERVER_TIMEOUT_MS / 1000}s`)
}

function run(command, args) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { stdio: 'inherit' })
    child.on('error', (error) => {
      console.error(error.message)
      resolve(1)
    })
    child.on('exit', code => resolve(code ?? 1))
  })
}
