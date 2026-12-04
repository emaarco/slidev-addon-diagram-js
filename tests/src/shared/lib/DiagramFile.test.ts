import { describe, expect, it, vi } from 'vitest'
import { DiagramFile } from '../../../../src/shared/lib/DiagramFile'
import { sha256Hex } from '../../../../src/shared/lib/utils/sha256Hex'

const FILE_TEXT = '<definitions id="original" />'
const EDITED = '<definitions id="edited" />'

function json(status: number, body: object) {
  return { ok: status < 300, status, headers: new Headers({ 'content-type': 'application/json' }), json: () => Promise.resolve(body) }
}

// The dev server: GET answers the probe, POST the writes (in order).
function devServer(...writes: ReturnType<typeof json>[]) {
  const fetchMock = vi.fn((_url: string, init?: RequestInit) => Promise.resolve(
    init?.method === 'POST' ? writes.shift() ?? json(200, { hash: 'next' }) : json(200, { writable: true, exists: false }),
  ))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function postedBody(fetchMock: ReturnType<typeof devServer>, call = 0) {
  const posts = fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')
  return JSON.parse(posts[call][1]!.body as string)
}

async function deckFile(path: string | null = '/newsletter.bpmn') {
  const file = new DiagramFile(path ?? undefined, 'bpmn')
  await file.detectDeck()
  if (path) file.loaded(FILE_TEXT)
  return file
}

describe('DiagramFile', () => {
  it('targets its own file in the deck when the dev server writes', async () => {
    devServer()

    const file = await deckFile()

    expect(file.target.value).toEqual({ kind: 'deck', label: 'public/newsletter.bpmn' })
  })

  it('has no target in a built deck', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404, headers: new Headers() }))

    const file = await deckFile()

    expect(file.target.value).toBeNull()
  })

  it('sends the hash of the text it read, then the hash the server returns', async () => {
    const fetchMock = devServer(json(200, { hash: 'after-first-save' }))
    const file = await deckFile()
    file.closed(EDITED)

    expect(await file.save(EDITED)).toEqual({ kind: 'saved', label: 'public/newsletter.bpmn' })
    await file.save(EDITED)

    expect(postedBody(fetchMock, 0)).toEqual({ path: '/newsletter.bpmn', source: EDITED, baseHash: await sha256Hex(FILE_TEXT), force: false })
    expect(postedBody(fetchMock, 1).baseHash).toBe('after-first-save')
    expect(file.hasUnsavedEdits.value).toBe(false)
  })

  it('reports a conflict and keeps the edits', async () => {
    devServer(json(409, { hash: 'theirs', changedAt: 1000 }))
    const file = await deckFile()
    file.closed(EDITED)

    expect(await file.save(EDITED)).toEqual({ kind: 'conflict', label: 'public/newsletter.bpmn', changedAt: 1000 })
    expect(file.hasUnsavedEdits.value).toBe(true)
  })

  it('overwrites with force', async () => {
    const fetchMock = devServer()
    const file = await deckFile()

    await file.overwrite(EDITED)

    expect(postedBody(fetchMock).force).toBe(true)
  })

  it('reports why a write failed', async () => {
    devServer(json(500, { message: 'the file is read-only' }))
    const file = await deckFile()

    expect(await file.save(EDITED)).toEqual({ kind: 'failed', label: 'public/newsletter.bpmn', reason: 'the file is read-only' })
  })

  it('reports a dev server that is gone', async () => {
    devServer()
    const file = await deckFile()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    expect(await file.save(EDITED)).toEqual({ kind: 'unreachable' })
  })

  it('suggests a copy of the file, and new-diagram for a new diagram', async () => {
    devServer()

    expect((await deckFile('/diagrams/newsletter.bpmn')).suggestedName()).toBe('newsletter-copy.bpmn')
    expect((await deckFile(null)).suggestedName()).toBe('new-diagram.bpmn')
  })

  it('does not write the deck for a new diagram', async () => {
    const fetchMock = devServer()
    const file = await deckFile(null)

    expect(file.target.value).toBeNull()
    expect(await file.save(EDITED)).toEqual({ kind: 'cancelled' })
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0)
  })

  it('writes a picked file and saves into it from then on', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404, headers: new Headers() }))
    const write = vi.fn()
    vi.stubGlobal('showSaveFilePicker', vi.fn().mockResolvedValue({
      name: 'my-copy.bpmn',
      createWritable: () => Promise.resolve({ write, close: vi.fn() }),
    }))
    const picker = vi.mocked(globalThis as unknown as { showSaveFilePicker: ReturnType<typeof vi.fn> }).showSaveFilePicker
    const file = await deckFile()
    file.closed(EDITED)

    expect(await file.saveToPickedFile(() => Promise.resolve(EDITED))).toEqual({ kind: 'saved', label: 'my-copy.bpmn' })
    await file.save(EDITED)

    expect(picker).toHaveBeenCalledWith({ suggestedName: 'newsletter-copy.bpmn' })
    expect(write).toHaveBeenCalledTimes(2)
    expect(write).toHaveBeenCalledWith(EDITED)
    expect(file.target.value).toEqual({ kind: 'picked', label: 'my-copy.bpmn' })
    expect(file.hasUnsavedEdits.value).toBe(false)
  })

  it('treats a cancelled picker as nothing', async () => {
    const abort = Object.assign(new Error('cancelled'), { name: 'AbortError' })
    vi.stubGlobal('showSaveFilePicker', vi.fn().mockRejectedValue(abort))
    const file = new DiagramFile('/newsletter.bpmn', 'bpmn')

    expect(await file.saveToPickedFile(() => Promise.resolve(EDITED))).toEqual({ kind: 'cancelled' })
    expect(file.target.value).toBeNull()
  })

  it('counts the source Done hands back as unsaved unless it is what was saved', async () => {
    devServer()
    const file = await deckFile()

    file.closed(EDITED)
    expect(file.hasUnsavedEdits.value).toBe(true)

    await file.save(EDITED)
    file.closed(EDITED)
    expect(file.hasUnsavedEdits.value).toBe(false)
  })

  it('marks an edit in the workspace and clears it when Done hands back the text it started from', async () => {
    devServer()
    const file = await deckFile()

    file.edited(EDITED)
    expect(file.hasUnsavedEdits.value).toBe(true)

    file.closed(FILE_TEXT)
    expect(file.hasUnsavedEdits.value).toBe(false)
  })

  it('counts a new diagram as unsaved only once it differs from the blank one', () => {
    const file = new DiagramFile(undefined, 'bpmn')
    file.loaded('<blank />')

    file.closed('<blank />')
    expect(file.hasUnsavedEdits.value).toBe(false)
    file.closed(EDITED)
    expect(file.hasUnsavedEdits.value).toBe(true)
  })

  it('is named after its file, a picked file, or as a new diagram', async () => {
    vi.stubGlobal('showSaveFilePicker', vi.fn().mockResolvedValue({ name: 'mine.bpmn', createWritable: () => Promise.resolve({ write: vi.fn(), close: vi.fn() }) }))
    const file = new DiagramFile('/diagrams/newsletter.bpmn', 'bpmn')
    const blank = new DiagramFile(undefined, 'bpmn')

    expect(file.name.value).toBe('newsletter.bpmn')
    expect(file.isNew).toBe(false)
    expect(blank.name.value).toBe('New diagram.bpmn')
    expect(blank.isNew).toBe(true)

    await file.saveToPickedFile(() => Promise.resolve(EDITED))
    expect(file.name.value).toBe('mine.bpmn')
  })

  it('writes once when Save is asked for twice at the same time', async () => {
    const fetchMock = devServer()
    const file = await deckFile()

    const outcomes = await Promise.all([file.save(EDITED), file.save(EDITED)])

    expect(outcomes).toEqual([{ kind: 'saved', label: 'public/newsletter.bpmn' }, { kind: 'cancelled' }])
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1)
  })

  it('keeps an edit made while the file is written unsaved', async () => {
    let answer!: (response: ReturnType<typeof json>) => void
    devServer(new Promise(resolve => { answer = resolve }) as unknown as ReturnType<typeof json>)
    const file = await deckFile()
    file.edited(EDITED)

    const saving = file.save(EDITED)
    file.edited('<definitions id="edited-again" />')
    answer(json(200, { hash: 'saved' }))
    await saving

    expect(file.hasUnsavedEdits.value).toBe(true)
  })

  it('saves a copy into the deck that becomes the tile\'s file, next to the old one', async () => {
    const fetchMock = devServer()
    const file = await deckFile('/diagrams/newsletter.bpmn')
    file.edited(EDITED)
    expect(file.suggestedDeckPath()).toBe('diagrams/newsletter-copy.bpmn')

    expect(await file.saveToDeck('diagrams/newsletter-copy.bpmn', EDITED)).toEqual({ kind: 'saved', label: 'public/diagrams/newsletter-copy.bpmn' })

    expect(postedBody(fetchMock)).toEqual({ path: '/diagrams/newsletter-copy.bpmn', source: EDITED, baseHash: null, force: true })
    expect(file.name.value).toBe('newsletter-copy.bpmn')
    expect(file.slidePath).toBe('/diagrams/newsletter.bpmn')
    expect(file.target.value).toEqual({ kind: 'deck', label: 'public/diagrams/newsletter-copy.bpmn' })
    expect(file.hasUnsavedEdits.value).toBe(false)
  })

  it('keeps its file when a copy into the deck fails', async () => {
    devServer(json(403, { message: 'the path is outside public/' }))
    const file = await deckFile()

    expect(await file.saveToDeck('x.bpmn', EDITED)).toEqual({ kind: 'failed', label: 'public/x.bpmn', reason: 'the path is outside public/' })
    expect(file.name.value).toBe('newsletter.bpmn')
  })

  it('asks the dev server whether a file exists in public/', async () => {
    const fetchMock = devServer()
    const file = await deckFile()

    expect(await file.existsInDeck('diagrams/x.bpmn')).toBe(false)
    expect(fetchMock).toHaveBeenLastCalledWith(expect.stringMatching(/__diagram-js\/save\?path=%2Fdiagrams%2Fx\.bpmn$/), { cache: 'no-store' })
  })
})
