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

// The deck in `slidev dev` (the save endpoint answers) or built (it does not); POSTs answer in order.
function deck({ writable, writes = [] }: { writable: boolean; writes?: ReturnType<typeof json>[] }) {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (!url.includes('__diagram-js/save')) return Promise.resolve({ ok: true, text: () => Promise.resolve(FILE_SOURCE) })
    if (!writable) return Promise.resolve({ ok: false, status: 404, headers: new Headers() })
    if (init?.method === 'POST') return Promise.resolve(writes.shift() ?? json(200, { hash: 'saved' }))
    return Promise.resolve(json(200, { writable: true }))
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
    fileExtension: 'storm',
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

  // An edit in the open modeler.
  async function edit() {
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

    it('offers only Save as in a built deck while nothing is edited', async () => {
      deck({ writable: false })
      await mountModeler()
      await click('Open')

      expect(findButton('Save')).toBeUndefined()
      expect(findButton('Save as…')).toBeDefined()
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

      await click('Save as…')
      expect(showSaveFilePicker).toHaveBeenCalledWith({ suggestedName: 'board-copy.storm' })
      expect(toast()).toBe('Saved my-board.storm')
      expect(document.body.querySelector('.workspace-tab-name')!.textContent).toBe('my-board.storm')

      await edit()
      await click('Save')
      expect(write).toHaveBeenCalledTimes(2)
      expect(write).toHaveBeenLastCalledWith(EDITED_SOURCE)
    })

    it('makes a picked file the target in slidev dev too', async () => {
      const fetchMock = deck({ writable: true })
      const { write } = picker('my-board.storm')
      await mountModeler()
      await click('Open')

      await click('Save as…')
      await edit()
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

      await click('Save as…')

      expect(clickedDownloads).toEqual(['board-copy.storm'])
      expect(toast()).toContain('Downloaded board-copy.storm.')
    })

    it('names a new diagram after its notation', async () => {
      const fetchMock = deck({ writable: true })
      const { showSaveFilePicker } = picker('order-checkout.storm')
      await mountModeler({ save: true })
      await click('Open')

      await click('Save…')

      expect(showSaveFilePicker).toHaveBeenCalledWith({ suggestedName: 'new-diagram.storm' })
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

    it('opens Save as with Ctrl+Shift+S', async () => {
      deck({ writable: true })
      const showSaveFilePicker = vi.fn().mockRejectedValue(Object.assign(new Error('cancelled'), { name: 'AbortError' }))
      vi.stubGlobal('showSaveFilePicker', showSaveFilePicker)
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

