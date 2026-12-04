import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type VueWrapper, flushPromises, mount } from '@vue/test-utils'

vi.mock('@slidev/client', () => ({
  onSlideEnter: vi.fn(),
}))

const { shrinkWrapWidth } = vi.hoisted(() => ({ shrinkWrapWidth: vi.fn() }))
vi.mock('../../../../src/shared/lib/utils/shrinkWrapWidth', () => ({ shrinkWrapWidth }))

import type { ModelerNotation, StaticNotation } from '../../../../src/shared/lib/notation'
import DiagramModeler from '../../../../src/shared/ui/DiagramModeler.vue'
import { type FakeSession, fakeSession } from '../fakeSession'

const SAMPLE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="50" height="50"/></svg>'
const FILE_SOURCE = 'title Order Checkout'
const EDITED_SOURCE = 'title Order Checkout\nevent Order Placed [620, 300]'

function json(status: number, body: object) {
  return { ok: status < 300, status, headers: new Headers({ 'content-type': 'application/json' }), json: () => Promise.resolve(body) }
}

// The deck in `slidev dev` (the save endpoint answers) or built (it does not); POSTs answer in order. `existing` are
// the slide paths the endpoint reports as existing.
function deck({ writable, writes = [], existing = [] }: { writable: boolean; writes?: ReturnType<typeof json>[]; existing?: string[] }) {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (!url.includes('__diagram-js/save')) return Promise.resolve({ ok: true, text: () => Promise.resolve(FILE_SOURCE) })
    if (!writable) return Promise.resolve({ ok: false, status: 404, headers: new Headers() })
    if (init?.method === 'POST') return Promise.resolve(writes.shift() ?? json(200, { hash: 'saved' }))
    const path = new URL(url, 'http://deck').searchParams.get('path')
    return Promise.resolve(json(200, { writable: true, exists: !!path && existing.includes(path) }))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function writesTo(fetchMock: ReturnType<typeof deck>) {
  return fetchMock.mock.calls
    .filter(([, init]) => init?.method === 'POST')
    .map(([, init]) => JSON.parse(init!.body as string))
}

function findButton(label: string): HTMLButtonElement | undefined {
  return [...document.body.querySelectorAll('button')].find(button => button.textContent?.trim() === label)
}

// An entry of the More menu; its text ends with the entry's keys.
function menuItem(label: string): HTMLButtonElement | undefined {
  return [...document.body.querySelectorAll<HTMLButtonElement>('.workspace-menu button')]
    .find(button => button.textContent!.trim().startsWith(label))
}

function toast(): string | undefined {
  return document.body.querySelector('.workspace-toast-text')?.textContent?.replace(/\s+/g, ' ').trim()
}

function dialog(): string | undefined {
  return document.body.querySelector('.workspace-dialog')?.textContent?.replace(/\s+/g, ' ').trim()
}

describe('DiagramModeler.vue with save', () => {
  let wrapper: VueWrapper
  let session: FakeSession

  const notation: ModelerNotation & StaticNotation = {
    kind: 'Event Storming',
    rendering: 'static',
    blankSource: 'title New Board',
    sourceFormat: 'Storm', fileExtension: 'storm', filePathProp: 'eventStormingFilePath',
    exportSvg: () => Promise.resolve(SAMPLE_SVG),
    openModeler: () => Promise.resolve(session),
  }

  async function mountModeler(props: { filePath?: string; save?: boolean } = { filePath: '/board.storm', save: true }) {
    wrapper = mount(DiagramModeler, {
      attachTo: document.body,
      props: { ...props, notation, width: '100%', height: '500px' },
    })
    await flushPromises()
  }

  async function click(label: string) {
    findButton(label)!.click()
    await flushPromises()
  }

  async function clickInMore(label: string) {
    document.body.querySelector<HTMLButtonElement>('.diagram-workspace button[title="More"]')!.click()
    await flushPromises()
    menuItem(label)!.click()
    await flushPromises()
  }

  async function confirmDialog(label: string) {
    const primary = document.body.querySelector<HTMLButtonElement>('.workspace-dialog .is-primary')!
    expect(primary.textContent!.trim()).toBe(label)
    primary.click()
    await flushPromises()
  }

  async function choose(where: 'In the deck' | 'On this computer') {
    const radio = [...document.body.querySelectorAll<HTMLLabelElement>('.workspace-radio')].find(label => label.textContent!.includes(where))!
    radio.querySelector('input')!.click()
    await flushPromises()
  }

  // An edit in the open modeler; with `to`, it leads to that text.
  async function edit(to?: string) {
    if (to) {
      session.exportChanges.mockResolvedValue(to)
      session.exportSource.mockResolvedValue(to)
    }
    session.onChange.mock.calls.forEach(([listener]) => listener('model'))
    await flushPromises()
  }

  beforeEach(() => {
    session = fakeSession(EDITED_SOURCE)
    session.exportChanges.mockResolvedValue(EDITED_SOURCE)
    shrinkWrapWidth.mockReset().mockReturnValue(null)
  })

  afterEach(() => {
    wrapper.unmount()
  })

  it('writes the edited diagram to the tile file in slidev dev', async () => {
    const fetchMock = deck({ writable: true })
    await mountModeler()
    await click('Open')
    await edit()

    await click('Save')

    expect(writesTo(fetchMock)).toEqual([expect.objectContaining({ path: '/board.storm', source: EDITED_SOURCE, force: false })])
    expect(toast()).toBe('Saved public/board.storm')
    expect(document.body.querySelector('.workspace-save-state')!.textContent).toContain('Saved')
  })

  it('offers no saving and never calls the dev server without save', async () => {
    const fetchMock = deck({ writable: true })
    await mountModeler({ filePath: '/board.storm' })
    await click('Open')

    expect(findButton('Save')).toBeUndefined()
    expect(findButton('Save as…')).toBeUndefined()
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('__diagram-js'))).toHaveLength(0)
  })

  it('shows Saving… while the file is written', async () => {
    let answer!: (response: ReturnType<typeof json>) => void
    deck({ writable: true, writes: [new Promise(resolve => { answer = resolve }) as unknown as ReturnType<typeof json>] })
    await mountModeler()
    await click('Open')
    await edit()

    await click('Save')
    expect(document.body.querySelector('.workspace-save-state.is-saving')!.textContent).toContain('Saving…')

    answer(json(200, { hash: 'saved' }))
    await flushPromises()
    expect(document.body.querySelector('.workspace-save-state')!.textContent).toContain('Saved')
  })

  it('asks before overwriting a file that changed on disk', async () => {
    vi.setSystemTime(new Date(60_000))
    const fetchMock = deck({ writable: true, writes: [json(409, { hash: 'theirs', changedAt: 40_000 })] })
    await mountModeler()
    await click('Open')
    await edit()

    await click('Save')
    expect(dialog()).toContain('board.storm changed on disk')
    expect(dialog()).toContain('public/board.storm · changed 20 seconds ago')

    await click('Overwrite')
    expect(writesTo(fetchMock).map(write => write.force)).toEqual([false, true])
    expect(dialog()).toBeUndefined()
    expect(toast()).toBe('Saved public/board.storm')
  })

  it('keeps the edits and the file on disk when Esc cancels the conflict, and the window stays', async () => {
    const fetchMock = deck({ writable: true, writes: [json(409, { hash: 'theirs', changedAt: null })] })
    await mountModeler()
    await click('Open')
    await edit()

    await click('Save')
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await flushPromises()

    expect(dialog()).toBeUndefined()
    expect(document.body.querySelector('.diagram-workspace')).not.toBeNull()
    expect(writesTo(fetchMock)).toHaveLength(1)
    expect(document.body.querySelector('.workspace-tab-dirty')).not.toBeNull()
  })

  it('says why a write failed and offers Save as', async () => {
    deck({ writable: true, writes: [json(500, { message: 'the file is read-only' })] })
    await mountModeler()
    await click('Open')
    await edit()

    await click('Save')

    expect(toast()).toContain("Couldn't save public/board.storm: the file is read-only.")
    expect(document.body.querySelector('.workspace-toast-action')!.textContent).toBe('Save as…')
  })

  it('says when the dev server is gone', async () => {
    deck({ writable: true })
    await mountModeler()
    await click('Open')
    await edit()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await click('Save')

    expect(toast()).toContain("Couldn't reach the dev server.")
  })

  describe('Save as', () => {
    function picker(name: string) {
      const write = vi.fn()
      const showSaveFilePicker = vi.fn().mockResolvedValue({ name, createWritable: () => Promise.resolve({ write, close: vi.fn() }) })
      vi.stubGlobal('showSaveFilePicker', showSaveFilePicker)
      return { showSaveFilePicker, write }
    }

    it('offers only Save as, in More, in a built deck while nothing is edited', async () => {
      deck({ writable: false })
      await mountModeler()
      await click('Open')

      expect(findButton('Save')).toBeUndefined()
      expect(findButton('Save as…')).toBeUndefined()
      document.body.querySelector<HTMLButtonElement>('.diagram-workspace button[title="More"]')!.click()
      await flushPromises()
      expect(menuItem('Save as…')).toBeDefined()
      expect(menuItem('Save')!.textContent).toContain('Save as…')
      expect(document.body.querySelector('.workspace-menu-foot')!.textContent).toContain('This deck is built')
    })

    it('turns Save into Save as once a built deck holds edits', async () => {
      deck({ writable: false })
      await mountModeler()
      await click('Open')

      await edit()

      expect(document.body.querySelector('.workspace-save')!.textContent!.trim()).toBe('Save as…')
      expect(findButton('Save')).toBeUndefined()
    })

    it('writes a picked file and saves into it from then on', async () => {
      deck({ writable: false })
      const { showSaveFilePicker, write } = picker('my-board.storm')
      await mountModeler()
      await click('Open')

      await clickInMore('Save as…')
      expect(showSaveFilePicker).toHaveBeenCalledWith({ suggestedName: 'board-copy.storm' })
      expect(toast()).toBe('Saved my-board.storm')
      expect(document.body.querySelector('.workspace-tab-name')!.textContent).toBe('my-board.storm')

      await edit(`${EDITED_SOURCE}\ncommand Ship [800, 300]`)
      await click('Save')
      expect(write).toHaveBeenCalledTimes(2)
      expect(write).toHaveBeenLastCalledWith(`${EDITED_SOURCE}\ncommand Ship [800, 300]`)
    })

    it('makes a picked file the target in slidev dev too', async () => {
      const fetchMock = deck({ writable: true })
      const { showSaveFilePicker, write } = picker('my-board.storm')
      await mountModeler()
      await click('Open')

      await clickInMore('Save as…')
      await choose('On this computer')
      await confirmDialog('Save…')
      expect(showSaveFilePicker).toHaveBeenCalledWith({ suggestedName: 'board-copy.storm' })
      await edit(`${EDITED_SOURCE}\ncommand Ship [800, 300]`)
      expect(findButton('Save')!.title).toMatch(/^Save to my-board.storm \(/)
      await click('Save')

      expect(write).toHaveBeenCalledTimes(2)
      expect(writesTo(fetchMock)).toEqual([])
    })

    it('downloads a copy where the browser has no save picker', async () => {
      deck({ writable: false })
      const clickedDownloads: string[] = []
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { clickedDownloads.push(this.download) })
      vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:board'), revokeObjectURL: vi.fn() }))
      await mountModeler()
      await click('Open')

      await clickInMore('Save as…')

      expect(clickedDownloads).toEqual(['board-copy.storm'])
      expect(toast()).toContain('Downloaded board-copy.storm.')
    })

    it('names a new diagram after its notation', async () => {
      const fetchMock = deck({ writable: false })
      const { showSaveFilePicker } = picker('order-checkout.storm')
      await mountModeler({ save: true })
      await click('Open')

      await click('Save…')

      expect(showSaveFilePicker).toHaveBeenCalledWith({ suggestedName: 'new-diagram.storm' })
      expect(writesTo(fetchMock)).toEqual([])
    })

    it('asks where in slidev dev and saves a copy into the deck, which the tile then shows', async () => {
      const fetchMock = deck({ writable: true, existing: ['/diagrams/board-copy.storm'] })
      const copied = vi.fn().mockResolvedValue(undefined)
      vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: copied } })
      await mountModeler({ filePath: '/diagrams/board.storm', save: true })
      await click('Open')
      await edit()

      await clickInMore('Save as…')
      expect(dialog()).toContain('Save as')
      const input = document.body.querySelector<HTMLInputElement>('.workspace-save-as-name')!
      expect(input.value).toBe('diagrams/board-copy.storm')
      expect(dialog()).toContain('public/diagrams/board-copy.storm exists. Saving replaces it.')
      expect(dialog()).toContain('The slide still points to /diagrams/board.storm.')

      input.value = 'diagrams/checkout'
      input.dispatchEvent(new Event('input'))
      await flushPromises()
      expect(dialog()).not.toContain('exists')
      expect(dialog()).toContain('eventStormingFilePath="/diagrams/checkout.storm"')
      await confirmDialog('Save')

      expect(writesTo(fetchMock)).toEqual([{ path: '/diagrams/checkout.storm', source: EDITED_SOURCE, baseHash: null, force: true }])
      expect(dialog()).toBeUndefined()
      expect(toast()).toBe('Saved public/diagrams/checkout.storm. Point the slide at it to keep it after a reload.')
      expect(document.body.querySelector('.workspace-tab-name')!.textContent).toBe('checkout.storm')
      expect(document.body.querySelector('.workspace-save-state')!.textContent).toContain('Saved')

      await click('Copy prop')
      expect(copied).toHaveBeenCalledWith('eventStormingFilePath="/diagrams/checkout.storm"')

      await clickInMore('Save as…')
      expect(document.body.querySelector<HTMLInputElement>('.workspace-save-as-name')!.value).toBe('diagrams/checkout-copy.storm')
      expect(dialog()).toContain('The slide still points to /diagrams/board.storm.')
    })

    it('saves into the deck only once it knows whether the file exists', async () => {
      let answerCheck!: () => void
      const fetchMock = deck({ writable: true })
      const probe = fetchMock.getMockImplementation()!
      fetchMock.mockImplementation((url: string, init?: RequestInit) => (String(url).includes('?path=')
        ? new Promise(resolve => { answerCheck = () => resolve(probe(url, init)) }) as ReturnType<typeof probe>
        : probe(url, init)))
      await mountModeler()
      await click('Open')

      await clickInMore('Save as…')
      document.body.querySelector<HTMLButtonElement>('.workspace-dialog .is-primary')!.click()
      await flushPromises()
      expect(writesTo(fetchMock)).toEqual([])

      answerCheck()
      await flushPromises()
      await confirmDialog('Save')
      expect(writesTo(fetchMock)).toHaveLength(1)
    })

    it('refuses a path that leaves public/', async () => {
      const fetchMock = deck({ writable: true })
      await mountModeler()
      await click('Open')

      await clickInMore('Save as…')
      const input = document.body.querySelector<HTMLInputElement>('.workspace-save-as-name')!
      input.value = '../outside'
      input.dispatchEvent(new Event('input'))
      await flushPromises()
      await confirmDialog('Save')

      expect(dialog()).toContain('Keep the file inside public/')
      expect(writesTo(fetchMock)).toEqual([])
    })
  })

  describe('keys', () => {
    function press(key: string, modifiers: KeyboardEventInit): KeyboardEvent {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...modifiers })
      document.body.dispatchEvent(event)
      return event
    }

    it('saves with Cmd+S instead of the browser saving the page', async () => {
      const fetchMock = deck({ writable: true })
      await mountModeler()
      await click('Open')

      const event = press('s', { metaKey: true })
      await flushPromises()

      expect(event.defaultPrevented).toBe(true)
      expect(writesTo(fetchMock)).toHaveLength(1)
    })

    it('opens the Save as dialog with Ctrl+Shift+S in slidev dev; Esc closes only the dialog', async () => {
      deck({ writable: true })
      await mountModeler()
      await click('Open')

      press('S', { ctrlKey: true, shiftKey: true })
      await flushPromises()
      expect(dialog()).toContain('Save as')

      press('Escape', {})
      await flushPromises()
      expect(dialog()).toBeUndefined()
      expect(document.body.querySelector('.diagram-workspace')).not.toBeNull()
    })

    it('opens the picker with Ctrl+Shift+S in a built deck', async () => {
      const showSaveFilePicker = vi.fn().mockRejectedValue(Object.assign(new Error('cancelled'), { name: 'AbortError' }))
      vi.stubGlobal('showSaveFilePicker', showSaveFilePicker)
      deck({ writable: false })
      await mountModeler()
      await click('Open')
      press('S', { ctrlKey: true, shiftKey: true })
      await flushPromises()

      expect(showSaveFilePicker).toHaveBeenCalled()
      expect(toast()).toBeUndefined()
    })

    it('leaves Cmd+S alone once the workspace is closed', async () => {
      const fetchMock = deck({ writable: true })
      await mountModeler()
      await click('Open')
      await click('Done')

      const event = press('s', { metaKey: true })
      await flushPromises()

      expect(event.defaultPrevented).toBe(false)
      expect(writesTo(fetchMock)).toHaveLength(0)
    })
  })

  describe('the tile after Done', () => {
    function leavingIsQuestioned(): boolean {
      const event = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(event)
      return event.defaultPrevented
    }

    it('marks unsaved edits on Open and asks before the page is left', async () => {
      deck({ writable: true })
      await mountModeler()
      await click('Open')

      await click('Done')

      expect(findButton('Open · unsaved')).toBeDefined()
      expect(leavingIsQuestioned()).toBe(true)
    })

    it('marks nothing once the edits were saved', async () => {
      deck({ writable: true })
      await mountModeler()
      await click('Open')
      await edit()
      await click('Save')

      await click('Done')

      expect(findButton('Open')).toBeDefined()
      expect(leavingIsQuestioned()).toBe(false)
    })

    it('drops the dot of an edit that was undone', async () => {
      deck({ writable: true })
      await mountModeler()
      await click('Open')
      await edit()
      expect(document.body.querySelector('.workspace-tab-dirty')).not.toBeNull()

      session.exportChanges.mockResolvedValue(null)
      await edit()

      expect(document.body.querySelector('.workspace-tab-dirty')).toBeNull()
      expect(document.body.querySelector('.workspace-save-state')!.textContent).toContain('Saved')
    })

    it('asks before the page is left while the workspace is open', async () => {
      deck({ writable: true })
      await mountModeler()
      await click('Open')

      expect(leavingIsQuestioned()).toBe(true)
    })

    it('marks nothing without save', async () => {
      deck({ writable: true })
      await mountModeler({ filePath: '/board.storm' })
      await click('Open')

      await click('Done')

      expect(findButton('Open')).toBeDefined()
      expect(leavingIsQuestioned()).toBe(false)
    })
  })
})

