import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type VueWrapper, flushPromises, mount } from '@vue/test-utils'

vi.mock('@slidev/client', () => ({
  onSlideEnter: vi.fn(),
}))

// jsdom lays nothing out; the measuring itself has its own test.
const { shrinkWrapWidth } = vi.hoisted(() => ({ shrinkWrapWidth: vi.fn() }))
vi.mock('../../../../src/shared/lib/utils/shrinkWrapWidth', () => ({ shrinkWrapWidth }))

import { defineComponent, h, inject } from 'vue'
import type { LiveNotation, ModelerNotation, PreviewNotation, StaticNotation } from '../../../../src/shared/lib/notation'
import { OpenButtonAnchor } from '../../../../src/shared/lib/OpenButtonAnchor'
import { PillRoom } from '../../../../src/shared/lib/PillRoom'
import DiagramModeler from '../../../../src/shared/ui/DiagramModeler.vue'
import { type FakeSession, fakeSession } from '../fakeSession'
import type { TileFrame } from '../../../../src/shared/lib/TileFrame'

const SAMPLE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="50" height="50"/></svg>'
const FILE_SOURCE = 'title Order Checkout'
const EDITED_SOURCE = 'title Order Checkout\nevent Order Placed [620, 300]'
const MODELER_STYLES = '.djs-palette { top: 12px; }'


function modelerStylesAreApplied(): boolean {
  return [...document.head.querySelectorAll('style')].some(style => style.textContent === MODELER_STYLES)
}

function mockFetchSuccess(source = FILE_SOURCE) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    text: () => Promise.resolve(source),
  }))
}

function findButton(label: string): HTMLButtonElement | undefined {
  return [...document.body.querySelectorAll('button')].find(button => button.textContent?.includes(label))
}

function propertiesPanel(): HTMLElement | null {
  return document.body.querySelector('.diagram-modeler-properties-panel')
}

function propertiesToggle(): HTMLButtonElement | null {
  return document.body.querySelector('button[title="Properties"]')
}

// The docked panel is hidden with v-show on its aside.
function propertiesAreShown(): boolean {
  return propertiesPanel()!.parentElement!.style.display !== 'none'
}

function pressKey(): void {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
}

describe('DiagramModeler.vue', () => {
  let wrapper: VueWrapper
  let exportSvg: ReturnType<typeof vi.fn>
  let openModeler: ReturnType<typeof vi.fn>
  let session: FakeSession

  function staticNotation(overrides: Partial<ModelerNotation> = {}): ModelerNotation & StaticNotation {
    return { kind: 'Event Storming', rendering: 'static', blankSource: 'title New Board', sourceFormat: 'Storm', fileExtension: 'storm', filePathProp: 'eventStormingFilePath', exportSvg, openModeler, ...overrides }
  }

  function mountModeler(
    props: { filePath?: string; propertiesPanelOpen?: boolean; theme?: 'light' | 'dark'; frame?: TileFrame } = { filePath: 'board.storm' },
    notation: ModelerNotation & PreviewNotation = staticNotation(),
    slots: Record<string, unknown> = {},
  ) {
    wrapper = mount(DiagramModeler, {
      attachTo: document.body,
      slots,
      props: {
        ...props,
        notation,
        width: '100%',
        height: '500px',
        modelerStyles: MODELER_STYLES,
      },
    })
  }

  async function mountRenderedModeler(notation?: ModelerNotation & PreviewNotation, propertiesPanelOpen?: boolean) {
    mockFetchSuccess()
    mountModeler({ filePath: 'board.storm', propertiesPanelOpen }, notation)
    await flushPromises()
  }

  async function openWorkspace() {
    findButton('Open')!.click()
    await flushPromises()
  }

  async function done() {
    findButton('Done')!.click()
    await flushPromises()
  }

  async function openAndCloseWorkspace() {
    await openWorkspace()
    await done()
  }

  beforeEach(() => {
    session = fakeSession(FILE_SOURCE)
    exportSvg = vi.fn().mockResolvedValue(SAMPLE_SVG)
    openModeler = vi.fn().mockResolvedValue(session)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    shrinkWrapWidth.mockReset().mockReturnValue(null)
  })

  afterEach(() => {
    wrapper.unmount()
  })

  it('shows the preview and offers Open once the file is rendered', async () => {
    mockFetchSuccess()

    mountModeler()
    expect(findButton('Open')).toBeUndefined()
    await flushPromises()

    expect(wrapper.html()).toContain('<svg')
    expect(findButton('Open')).toBeDefined()
  })

  it('puts the preview and the workspace on the dark theme with theme="dark"', async () => {
    mockFetchSuccess()

    mountModeler({ filePath: 'board.storm', theme: 'dark' })
    await flushPromises()
    await openWorkspace()

    expect(wrapper.find('.diagram-modeler').classes()).toContain('diagram-theme-dark')
    expect(document.body.querySelector('.diagram-workspace')!.classList).toContain('diagram-theme-dark')
    // Teleported to <body>, the workspace is a roles scope of its own.
    expect(document.body.querySelector('.diagram-workspace')!.classList).toContain('dj-scope')
  })

  it('keeps the preview and the workspace on the light theme by default', async () => {
    await mountRenderedModeler()
    await openWorkspace()

    expect(wrapper.find('.diagram-modeler').classes()).not.toContain('diagram-theme-dark')
    expect(document.body.querySelector('.diagram-workspace')!.classList).not.toContain('diagram-theme-dark')
  })

  it('does not offer editing when the file cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))

    mountModeler()
    await flushPromises()

    expect(wrapper.text()).toContain('Failed to load Event Storming')
    expect(findButton('Open')).toBeUndefined()
  })

  it('starts from the blank source without fetching when no file is given', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)

    mountModeler({})
    await flushPromises()

    expect(fetchSpy).not.toHaveBeenCalled()
    expect(exportSvg.mock.calls[0][0]).toBe('title New Board')
    expect(findButton('Open')).toBeDefined()
  })

  describe('the frame', () => {
    function tileStyle(): CSSStyleDeclaration {
      return (wrapper.element as HTMLElement).style
    }

    it('draws a card with Open at the tile inset by default', async () => {
      await mountRenderedModeler()

      expect(wrapper.classes()).toContain('diagram-tile--card')
      expect(findButton('Open')!.style.top).toBe('var(--diagram-js-tile-inset, 8px)')
      expect(findButton('Open')!.style.right).toBe('var(--diagram-js-tile-inset, 8px)')
    })

    it('puts Open into the head row the preview announces, and back into the corner without one', async () => {
      await mountRenderedModeler()
      const preview = wrapper.find('.diagram-modeler-preview').element as HTMLElement
      Object.defineProperty(preview, 'offsetWidth', { value: 800, configurable: true })
      preview.getBoundingClientRect = () => new DOMRect(0, 0, 800, 400)

      OpenButtonAnchor.announce(wrapper.find('.static-diagram').element as HTMLElement, new DOMRect(8, 8, 700, 40))
      await flushPromises()
      expect(findButton('Open')!.style.top).toBe('17px')
      expect(findButton('Open')!.style.right).toBe('98px')

      OpenButtonAnchor.announce(wrapper.find('.static-diagram').element as HTMLElement, null)
      await flushPromises()
      expect(findButton('Open')!.style.top).toBe('var(--diagram-js-tile-inset, 8px)')
    })

    it('with frame="none" draws no card and shrinks to the diagram once it is rendered', async () => {
      shrinkWrapWidth.mockReturnValue(420)
      mockFetchSuccess()
      mountModeler({ filePath: 'board.storm', frame: 'none' })
      await flushPromises()

      expect(wrapper.classes()).not.toContain('diagram-tile--card')
      expect(tileStyle().maxWidth).toBe('420px')
    })

    it('measures an edited diagram at full width again', async () => {
      shrinkWrapWidth.mockReturnValue(420)
      session.exportChanges.mockResolvedValue(EDITED_SOURCE)
      mockFetchSuccess()
      mountModeler({ filePath: 'board.storm', frame: 'none' })
      await flushPromises()
      shrinkWrapWidth.mockReturnValue(null)

      await openAndCloseWorkspace()

      expect(exportSvg).toHaveBeenLastCalledWith(EDITED_SOURCE, expect.anything())
      expect(tileStyle().maxWidth).toBe('')
    })
  })

  describe('with data', () => {
    const DATA = { data: `<template #data="{ placement, mode }"><p class="test-data">{{ placement }} {{ mode }}</p></template>` }

    it('shows the data inside the tile, which keeps its height, and bottom-left in the workspace in its mode', async () => {
      mockFetchSuccess()
      mountModeler({ filePath: 'board.storm' }, staticNotation(), DATA)
      await flushPromises()

      expect(wrapper.find('.diagram-modeler-preview .diagram-modeler-bottom-left > .test-data').text()).toBe('tile model')
      expect((wrapper.element as HTMLElement).style.height).toBe('500px')

      await openWorkspace()
      expect(document.body.querySelector('.diagram-workspace .workspace-bottom-left .test-data')?.textContent).toBe('workspace model')
      expect(wrapper.find('.diagram-modeler-preview .test-data').exists()).toBe(true)
    })
  })

  it('opens the modeler fullscreen with the rendered source', async () => {
    await mountRenderedModeler()

    await openWorkspace()

    expect(openModeler).toHaveBeenCalledOnce()
    const [source, { canvas, propertiesPanel }] = openModeler.mock.calls[0]
    expect(source).toBe(FILE_SOURCE)
    expect(document.body.contains(canvas)).toBe(true)
    expect(propertiesPanel).toBeUndefined()
    expect(findButton('Done')).toBeDefined()
  })

  it('shows the edited diagram in the preview after closing', async () => {
    session.exportChanges.mockResolvedValue(EDITED_SOURCE)
    await mountRenderedModeler()

    await openAndCloseWorkspace()

    expect(exportSvg).toHaveBeenCalledTimes(2)
    expect(exportSvg.mock.calls[1][0]).toBe(EDITED_SOURCE)
    expect(findButton('Done')).toBeUndefined()
  })

  it('reopens the modeler with the edited source', async () => {
    session.exportChanges.mockResolvedValue(EDITED_SOURCE)
    await mountRenderedModeler()
    await openAndCloseWorkspace()

    await openWorkspace()

    expect(openModeler.mock.calls[1][0]).toBe(EDITED_SOURCE)
  })

  it('leaves the focus off the tile after Done, so the slide keys work again', async () => {
    await mountRenderedModeler()

    await openAndCloseWorkspace()

    expect(document.activeElement?.tagName).not.toBe('BUTTON')
  })

  it('leaves the preview alone when nothing was edited', async () => {
    await mountRenderedModeler()

    await openAndCloseWorkspace()

    expect(exportSvg).toHaveBeenCalledOnce()
  })

  it('destroys the modeler when closing', async () => {
    await mountRenderedModeler()

    await openAndCloseWorkspace()

    expect(session.destroy).toHaveBeenCalledOnce()
  })

  it('keeps the preview when the edited diagram cannot be exported', async () => {
    session.exportChanges.mockImplementation(() => {
      throw new Error('export failed')
    })
    await mountRenderedModeler()

    await openAndCloseWorkspace()

    expect(exportSvg).toHaveBeenCalledOnce()
    expect(session.destroy).toHaveBeenCalledOnce()
    expect(wrapper.html()).toContain('<svg')
  })

  it('keeps the preview when an asynchronous export fails', async () => {
    session.exportChanges.mockRejectedValue(new Error('export failed'))
    await mountRenderedModeler()

    await openAndCloseWorkspace()

    expect(exportSvg).toHaveBeenCalledOnce()
    expect(session.destroy).toHaveBeenCalledOnce()
    expect(findButton('Done')).toBeUndefined()
  })

  it('destroys a modeler that finishes opening after the overlay was closed', async () => {
    let finishOpening!: (opened: FakeSession) => void
    openModeler.mockReturnValueOnce(new Promise((resolve) => { finishOpening = resolve }))
    await mountRenderedModeler()
    await openWorkspace()

    await done()
    finishOpening(session)
    await flushPromises()

    expect(session.destroy).toHaveBeenCalledOnce()
    expect(session.exportChanges).not.toHaveBeenCalled()
    expect(findButton('Done')).toBeUndefined()
    expect(modelerStylesAreApplied()).toBe(false)
  })

  it('says in the window that the modeler cannot be opened, and Done closes it', async () => {
    openModeler.mockRejectedValueOnce(new Error('broken source'))
    await mountRenderedModeler()

    await openWorkspace()

    expect(document.body.querySelector('.workspace-error')?.textContent).toContain('broken source')
    expect(console.error).toHaveBeenCalled()
    await done()
    expect(document.body.querySelector('.diagram-workspace')).toBeNull()
    expect(modelerStylesAreApplied()).toBe(false)
    expect(findButton('Open')).toBeDefined()
  })

  it('keeps only the modeler of the latest Open when an earlier one finishes opening late', async () => {
    const lateSession = fakeSession()
    let finishFirstOpening!: (opened: FakeSession) => void
    openModeler.mockReturnValueOnce(new Promise((resolve) => { finishFirstOpening = resolve }))
    await mountRenderedModeler()
    await openWorkspace()
    await done()
    await openWorkspace()

    finishFirstOpening(lateSession)
    await flushPromises()
    await done()

    expect(lateSession.destroy).toHaveBeenCalledOnce()
    expect(lateSession.exportChanges).not.toHaveBeenCalled()
    expect(session.exportChanges).toHaveBeenCalledOnce()
  })

  it('applies the modeler styles only while the modeler is open', async () => {
    await mountRenderedModeler()
    expect(modelerStylesAreApplied()).toBe(false)

    await openWorkspace()
    expect(modelerStylesAreApplied()).toBe(true)

    await done()
    expect(modelerStylesAreApplied()).toBe(false)
  })

  it('removes the modeler styles when the slide is unmounted with the modeler open', async () => {
    await mountRenderedModeler()
    await openWorkspace()

    wrapper.unmount()

    expect(modelerStylesAreApplied()).toBe(false)
  })

  it('lets the modeler see key strokes but keeps them from the slide navigation while open', async () => {
    const modelerShortcuts = vi.fn()
    const slideNavigation = vi.fn()
    document.addEventListener('keydown', modelerShortcuts)
    window.addEventListener('keydown', slideNavigation)
    await mountRenderedModeler()
    await openWorkspace()

    pressKey()

    expect(modelerShortcuts).toHaveBeenCalledOnce()
    expect(slideNavigation).not.toHaveBeenCalled()
    document.removeEventListener('keydown', modelerShortcuts)
    window.removeEventListener('keydown', slideNavigation)
  })

  it('hands key strokes back to the slide navigation after closing', async () => {
    const slideNavigation = vi.fn()
    window.addEventListener('keydown', slideNavigation)
    await mountRenderedModeler()
    await openAndCloseWorkspace()

    pressKey()

    expect(slideNavigation).toHaveBeenCalledOnce()
    window.removeEventListener('keydown', slideNavigation)
  })

  it('destroys an open modeler when the slide is unmounted', async () => {
    await mountRenderedModeler()
    await openWorkspace()

    wrapper.unmount()

    expect(session.destroy).toHaveBeenCalledOnce()
  })

  describe('with a properties panel', () => {
    const notationWithPanel = () => staticNotation({ hasPropertiesPanel: true })

    it('hands the modeler a properties panel container next to the canvas', async () => {
      await mountRenderedModeler(notationWithPanel())

      await openWorkspace()

      const [, containers] = openModeler.mock.calls[0]
      expect(containers.propertiesPanel).toBe(propertiesPanel())
      expect(document.body.contains(containers.canvas)).toBe(true)
    })

    it('offers no panel toggle without a properties panel', async () => {
      await mountRenderedModeler()

      await openWorkspace()

      expect(propertiesPanel()).toBeNull()
      expect(propertiesToggle()).toBeNull()
    })

    it('opens with the panel collapsed by default', async () => {
      await mountRenderedModeler(notationWithPanel())

      await openWorkspace()

      expect(propertiesAreShown()).toBe(false)
      expect(propertiesToggle()!.getAttribute('aria-pressed')).toBe('false')
    })

    it('opens with the panel expanded when asked to', async () => {
      await mountRenderedModeler(notationWithPanel(), true)

      await openWorkspace()

      expect(propertiesAreShown()).toBe(true)
      expect(propertiesToggle()!.getAttribute('aria-pressed')).toBe('true')
    })

    it('shows the panel and tells the modeler it was resized', async () => {
      await mountRenderedModeler(notationWithPanel())
      await openWorkspace()

      propertiesToggle()!.click()
      await flushPromises()

      expect(propertiesAreShown()).toBe(true)
      expect(propertiesToggle()!.getAttribute('aria-pressed')).toBe('true')
      expect(session.resized).toHaveBeenCalledOnce()
    })

    it('hides the shown panel again', async () => {
      await mountRenderedModeler(notationWithPanel())
      await openWorkspace()
      propertiesToggle()!.click()
      await flushPromises()

      propertiesToggle()!.click()
      await flushPromises()

      expect(propertiesAreShown()).toBe(false)
      expect(session.resized).toHaveBeenCalledTimes(2)
    })

    it('opens with the panel collapsed again after it was shown in the last session', async () => {
      await mountRenderedModeler(notationWithPanel())
      await openWorkspace()
      propertiesToggle()!.click()
      await flushPromises()
      await done()

      await openWorkspace()

      expect(propertiesAreShown()).toBe(false)
      expect(propertiesToggle()!.getAttribute('aria-pressed')).toBe('false')
    })
  })

  describe('with a live preview', () => {
    let previewViewers: Array<{ show: ReturnType<typeof vi.fn>; fit: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn> }>

    function liveNotation(): ModelerNotation & LiveNotation {
      return {
        kind: 'BPMN',
        rendering: 'live',
        blankSource: '<definitions/>',
        sourceFormat: 'XML',
        fileExtension: 'bpmn',
        filePathProp: 'bpmnFilePath',
        openModeler,
        createViewer: vi.fn(async () => {
          const viewer = { show: vi.fn().mockResolvedValue(undefined), fit: vi.fn(), destroy: vi.fn() }
          previewViewers.push(viewer)
          return viewer
        }),
      }
    }

    async function mountLiveModeler(frame?: TileFrame, slots: Record<string, unknown> = {}) {
      mockFetchSuccess()
      mountModeler({ filePath: 'process.bpmn', frame }, liveNotation(), slots)
      const previewCanvas = wrapper.find('.live-diagram-canvas').element
      Object.defineProperty(previewCanvas, 'clientWidth', { get: () => 800 })
      Object.defineProperty(previewCanvas, 'clientHeight', { get: () => 600 })
      await vi.waitFor(() => expect(findButton('Open')).toBeDefined())
    }

    beforeEach(() => {
      previewViewers = []
    })

    it('shows the file in a live viewer instead of a static SVG', async () => {
      await mountLiveModeler()

      expect(previewViewers).toHaveLength(1)
      expect(previewViewers[0].show).toHaveBeenCalledWith(FILE_SOURCE)
      expect(wrapper.find('.static-diagram').exists()).toBe(false)
    })

    it('opens the modeler with the source the live viewer shows', async () => {
      await mountLiveModeler()

      await openWorkspace()

      expect(openModeler.mock.calls[0][0]).toBe(FILE_SOURCE)
    })

    describe('with a data pill on the tile', () => {
      let pillRoom: PillRoom | undefined

      // The pill measures itself into the room the tile provides: here 30px at the bottom of a 300px tile.
      const TilePill = defineComponent({
        setup() {
          pillRoom = inject(PillRoom.key)
          return () => h('p', { class: 'test-pill' })
        },
      })

      // The same pill measures itself again: its height at the bottom of the tile changes.
      let pillHeight = 0
      const tile = document.createElement('div')
      Object.defineProperty(tile, 'clientHeight', { get: () => 300 })
      const anchor = tile.appendChild(document.createElement('div'))
      Object.defineProperty(anchor, 'offsetTop', { get: () => 300 - pillHeight })

      function pillTakes(height: number): void {
        pillHeight = height
        pillRoom!.measure(anchor)
      }

      it('fits the diagram above the pill, and again when the pill changes', async () => {
        await mountLiveModeler(undefined, { data: TilePill })

        pillTakes(30)
        await flushPromises()
        expect(previewViewers[0].fit).toHaveBeenLastCalledWith(30)

        pillTakes(0)
        await flushPromises()
        expect(previewViewers[0].fit).toHaveBeenLastCalledWith(0)
      })

      it('with frame="none" shrinks to the diagram above the pill once the pill takes its room', async () => {
        await mountLiveModeler('none', { data: TilePill })
        expect(shrinkWrapWidth).toHaveBeenLastCalledWith(expect.any(HTMLElement), 0)

        pillTakes(30)
        await flushPromises()

        expect(shrinkWrapWidth).toHaveBeenLastCalledWith(expect.any(HTMLElement), 30)
        // Measured once the diagram is refitted above the pill.
        expect(previewViewers[0].fit).toHaveBeenLastCalledWith(30)
        expect(previewViewers[0].fit.mock.invocationCallOrder.at(-1)).toBeLessThan(shrinkWrapWidth.mock.invocationCallOrder.at(-1)!)
      })
    })

    it('shows the edited diagram in the live viewer after closing', async () => {
      session.exportChanges.mockResolvedValue(EDITED_SOURCE)
      await mountLiveModeler()

      await openAndCloseWorkspace()

      await vi.waitFor(() => expect(previewViewers).toHaveLength(2))
      expect(previewViewers[1].show).toHaveBeenCalledWith(EDITED_SOURCE)
      expect(previewViewers[0].destroy).toHaveBeenCalledOnce()
    })
  })
})
