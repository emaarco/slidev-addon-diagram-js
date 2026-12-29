// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ServedDeck } from '../../../tools/render-check/ServedDeck.mjs'

describe('ServedDeck', () => {
  const distDir = mkdtempSync(join(tmpdir(), 'served-deck-'))
  let deck: ServedDeck

  beforeAll(async () => {
    writeFileSync(join(distDir, 'index.html'), 'the deck')
    writeFileSync(join(distDir, 'a.js'), 'a script')
    deck = await ServedDeck.start(distDir)
  })

  afterAll(async () => {
    await deck.close()
    rmSync(distDir, { recursive: true, force: true })
  })

  it('answers the URL of a slide with the deck', async () => {
    expect(await (await fetch(deck.urlOf(7))).text()).toBe('the deck')
  })

  it('serves a script as a script, which a browser needs to run a module', async () => {
    const response = await fetch(`${deck.origin}/a.js`)

    expect(response.headers.get('Content-Type')).toBe('text/javascript')
    expect(await response.text()).toBe('a script')
  })

  it('answers a missing diagram with 404, not with the deck', async () => {
    expect((await fetch(`${deck.origin}/gone.owm`)).status).toBe(404)
  })
})
