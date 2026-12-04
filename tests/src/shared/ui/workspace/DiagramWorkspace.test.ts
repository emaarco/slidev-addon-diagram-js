import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type VueWrapper, flushPromises, mount } from '@vue/test-utils'
import { DiagramFile } from '../../../../../src/shared/lib/DiagramFile'
import type { ModelerNotation, SessionChange } from '../../../../../src/shared/lib/notation'
import DiagramWorkspace from '../../../../../src/shared/ui/workspace/DiagramWorkspace.vue'
import { type FakeSession, fakeSession } from '../../fakeSession'

const SOURCE = 'title Order Checkout'

function button(title: string): HTMLButtonElement | null {
  return document.body.querySelector(`.diagram-workspace button[title^="${title}"]`)
}

function press(key: string, init: KeyboardEventInit = {}, target: EventTarget = document.body): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

describe('DiagramWorkspace.vue', () => {
  let wrapper: VueWrapper
  let session: FakeSession
  let notation: ModelerNotation

  async function openWorkspace(props: Record<string, unknown> = {}) {
    wrapper = mount(DiagramWorkspace, {
      attachTo: document.body,
      props: { open: true, notation, source: SOURCE, file: new DiagramFile('/board.storm', 'storm'), ...props },
    })
    await flushPromises()
  }

  // The listener the window registered on its session.
  function fire(change: SessionChange) {
    session.onChange.mock.calls[0][0](change)
  }

  beforeEach(() => {
    session = fakeSession(SOURCE)
    notation = { kind: 'Event Storming', blankSource: 'title New Board', fileExtension: 'storm', openModeler: vi.fn().mockResolvedValue(session) }
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  it('opens the source in a window over the slide, named after the file', async () => {
    await openWorkspace()

    const window = document.body.querySelector('.diagram-workspace')!
    expect(window.classList).toContain('dj-scope')
    expect(window.querySelector('.workspace-tab-name')!.textContent).toBe('board.storm')
    expect(notation.openModeler).toHaveBeenCalledWith(SOURCE, { canvas: window.querySelector('.workspace-canvas'), propertiesPanel: undefined })
  })

  it('locates the selection after the file name and follows it', async () => {
    await openWorkspace()
    const location = () => [...document.body.querySelectorAll('.workspace-location-step')].map(step => step.textContent)

    expect(location()).toEqual(['board.storm'])
    session.location.mockReturnValue([{ id: 'Order', label: 'Order Placed' }])
    fire('selection')
    await flushPromises()

    expect(location()).toEqual(['board.storm', 'Order Placed'])
  })

  it('zooms in steps, to 100 % and back to the fitted view', async () => {
    session.zoom.mockReturnValue(0.8)
    await openWorkspace()
    expect(document.body.querySelector('.workspace-zoom-level')!.textContent).toBe('80%')

    button('Zoom in')!.click()
    button('Zoom out')!.click()
    button('Zoom to 100')!.click()
    button('Fit')!.click()

    expect(session.zoomTo.mock.calls).toEqual([[0.9], [0.75], [1]])
    expect(session.fit).toHaveBeenCalledOnce()
  })

  it('shows the new zoom after the canvas zoomed, and no zoom where the view has none', async () => {
    await openWorkspace()

    session.zoom.mockReturnValue(1.5)
    fire('zoom')
    await flushPromises()
    expect(document.body.querySelector('.workspace-zoom-level')!.textContent).toBe('150%')

    session.zoom.mockReturnValue(null)
    fire('view')
    await flushPromises()
    expect(document.body.querySelector('.workspace-zoom')).toBeNull()
  })

  it('keeps the left edge free for the palette', async () => {
    await openWorkspace()

    expect(session.setLeftInset).toHaveBeenCalled()
  })

  it('marks the tab after an edit', async () => {
    await openWorkspace()
    expect(document.body.querySelector('.workspace-tab-dirty')).toBeNull()

    fire('model')
    await flushPromises()

    expect(document.body.querySelector('.workspace-tab-dirty')!.getAttribute('title')).toBe('Edited, not saved')
    expect(document.body.querySelector('.workspace-save-state')!.textContent).toContain('Not saved')
  })

  it('hands back the edited source on Done and destroys the modeler', async () => {
    session.exportChanges.mockResolvedValue('title Edited')
    await openWorkspace()

    document.body.querySelector<HTMLButtonElement>('.workspace-done')!.click()
    await flushPromises()

    expect(wrapper.emitted('done')).toEqual([['title Edited']])
    expect(session.destroy).toHaveBeenCalledOnce()
  })

  describe('keys', () => {
    it('closes with Esc', async () => {
      await openWorkspace()

      press('Escape')
      await flushPromises()

      expect(wrapper.emitted('done')).toEqual([[null]])
    })

    it('keeps Esc for an input, a drag on the canvas and a key the modeler handled', async () => {
      await openWorkspace()
      const input = document.createElement('input')
      document.body.querySelector('.workspace-canvas')!.appendChild(input)
      const dragging = document.createElement('div')

      press('Escape', {}, input)
      document.body.querySelector('.workspace-canvas')!.appendChild(dragging)
      dragging.classList.add('djs-drag-active')
      press('Escape')
      dragging.remove()
      const handled = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      handled.preventDefault()
      document.body.dispatchEvent(handled)
      await flushPromises()

      expect(wrapper.emitted('done')).toBeUndefined()
    })

    it('lets the modeler see key strokes but keeps them from the slide navigation', async () => {
      const modelerShortcuts = vi.fn()
      const slideNavigation = vi.fn()
      document.addEventListener('keydown', modelerShortcuts)
      window.addEventListener('keydown', slideNavigation)
      await openWorkspace()

      press('ArrowRight')

      expect(modelerShortcuts).toHaveBeenCalledOnce()
      expect(slideNavigation).not.toHaveBeenCalled()
      document.removeEventListener('keydown', modelerShortcuts)
      window.removeEventListener('keydown', slideNavigation)
    })

    it('says that saving is off on Cmd+S instead of the browser saving the page', async () => {
      await openWorkspace()

      const event = press('s', { metaKey: true })
      await flushPromises()

      expect(event.defaultPrevented).toBe(true)
      expect(document.body.querySelector('.workspace-toast')!.textContent).toContain('Saving is off on this slide')
    })
  })

  it('hands the edits back once, however often Done is asked for', async () => {
    let finishExport!: (source: string) => void
    session.exportChanges.mockReturnValue(new Promise(resolve => { finishExport = resolve }))
    await openWorkspace()

    press('Escape')
    press('Escape')
    document.body.querySelector<HTMLButtonElement>('.workspace-done')!.click()
    finishExport('title Edited')
    await flushPromises()

    expect(wrapper.emitted('done')).toEqual([['title Edited']])
    expect(session.destroy).toHaveBeenCalledOnce()
  })

  it('gives the canvas of the modeler the focus, so its keys work at once', async () => {
    notation.openModeler = vi.fn(async ({}, { canvas }: { canvas: HTMLElement }) => {
      canvas.innerHTML = '<svg tabindex="0"></svg>'
      return session
    }) as unknown as ModelerNotation['openModeler']
    await openWorkspace()

    expect(document.activeElement).toBe(document.body.querySelector('.workspace-canvas svg'))
  })
})
