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
    notation = { kind: 'Event Storming', blankSource: 'title New Board', sourceFormat: 'Storm', fileExtension: 'storm', filePathProp: 'eventStormingFilePath', openModeler: vi.fn().mockResolvedValue(session) }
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

  it('has no Save as of its own in the top row: it lives in More', async () => {
    await openWorkspace({ save: true })

    expect([...document.body.querySelectorAll('.workspace-locrow > button')].map(tool => tool.textContent!.trim()))
      .not.toContain('Save as…')
  })

  describe('outline', () => {
    beforeEach(() => {
      session.outline.mockReturnValue([{ id: 'Order', label: 'Order Placed', group: 'Domain events' }])
    })

    it('opens from the location row and keeps the palette and itself free on the left', async () => {
      await openWorkspace()
      session.setLeftInset.mockClear()

      button('Outline')!.click()
      await flushPromises()
      await new Promise(resolve => requestAnimationFrame(resolve))

      expect(document.body.querySelector('.workspace-outline-row')!.textContent).toBe('Order Placed')
      expect(session.setLeftInset).toHaveBeenLastCalledWith(4 + 8 + 280)
      expect(document.body.querySelector<HTMLElement>('.workspace-views')!.style.getPropertyValue('--workspace-islands-right')).toBe('292px')
    })

    it('opens with Cmd+K, the filter focused, and reveals what the filter finds', async () => {
      await openWorkspace()

      const event = press('k', { metaKey: true })
      await flushPromises()

      expect(event.defaultPrevented).toBe(true)
      const filter = document.body.querySelector<HTMLInputElement>('.workspace-outline-filter input')!
      expect(document.activeElement).toBe(filter)
      filter.value = 'order'
      filter.dispatchEvent(new Event('input'))
      await flushPromises()
      filter.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      expect(session.reveal).toHaveBeenCalledWith('Order')
    })

    it('hints on hover and closes with Esc before the window does, also from its filter', async () => {
      await openWorkspace()
      press('k', { ctrlKey: true })
      await flushPromises()
      document.body.querySelector('.workspace-outline-row')!.dispatchEvent(new MouseEvent('mouseenter'))
      expect(session.hint).toHaveBeenCalledWith('Order')

      press('Escape', {}, document.body.querySelector('.workspace-outline-filter input')!)
      await flushPromises()

      expect(document.body.querySelector('.workspace-outline')).toBeNull()
      expect(session.hint).toHaveBeenLastCalledWith(null)
      expect(wrapper.emitted('done')).toBeUndefined()
    })
  })

  describe('source', () => {
    it('shows the source over the canvas, labelled with its format, and follows every edit', async () => {
      await openWorkspace()

      button('Storm source')!.click()
      await flushPromises()
      expect(button('Storm source')!.textContent!.trim()).toBe('Storm')
      expect(document.body.querySelector('.workspace-source-code')!.textContent).toContain('title Order Checkout')
      expect(document.body.querySelector('.workspace-canvas')!.classList).toContain('is-covered')
      expect(document.body.querySelector('.workspace-zoom')).toBeNull()

      session.exportSource.mockResolvedValue('title Order Checkout\nevent Order Placed [620, 300]')
      fire('model')
      await flushPromises()
      expect(document.body.querySelector('.workspace-source-code')!.textContent).toContain('event Order Placed')
    })

    it('goes back to the canvas with Esc, then closes the window', async () => {
      await openWorkspace()
      button('Storm source')!.click()
      await flushPromises()

      press('Escape')
      await flushPromises()
      expect(document.body.querySelector('.workspace-source')).toBeNull()
      expect(wrapper.emitted('done')).toBeUndefined()

      press('Escape')
      await flushPromises()
      expect(wrapper.emitted('done')).toEqual([[null]])
    })
  })

  describe('More', () => {
    async function openMore() {
      button('More')!.click()
      await flushPromises()
    }

    function menuItem(label: string): HTMLButtonElement {
      return [...document.body.querySelectorAll<HTMLButtonElement>('.workspace-menu button')].find(item => item.textContent!.trim().startsWith(label))!
    }

    it('offers Export then Copy, and File only with save', async () => {
      await openWorkspace()
      await openMore()
      expect([...document.body.querySelectorAll('.workspace-menu-head')].map(head => head.textContent)).toEqual(['Export', 'Copy'])
      expect(menuItem('Export as PNG')).toBeDefined()
      expect(menuItem('Copy Storm')).toBeDefined()
      wrapper.unmount()

      await openWorkspace({ save: true })
      await openMore()
      expect([...document.body.querySelectorAll('.workspace-menu-head')].map(head => head.textContent)).toEqual(['File', 'Export', 'Copy'])
    })

    it('copies the source and says so', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined)
      vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
      await openWorkspace()
      await openMore()

      menuItem('Copy Storm').click()
      await flushPromises()

      expect(writeText).toHaveBeenCalledWith(SOURCE)
      expect(document.body.querySelector('.workspace-menu')).toBeNull()
      expect(document.body.querySelector('.workspace-toast')!.textContent).toContain('Copied the Storm of board.storm')
      vi.unstubAllGlobals()
    })

    it('exports the SVG under the file\'s name, and says when the view has no image', async () => {
      vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:svg'), revokeObjectURL: vi.fn() }))
      const downloads: string[] = []
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { downloads.push(this.download) })
      await openWorkspace()

      await openMore()
      menuItem('Export as SVG').click()
      await flushPromises()
      expect(downloads).toEqual(['board.svg'])

      session.exportSvg.mockResolvedValue(null)
      await openMore()
      menuItem('Export as SVG').click()
      await flushPromises()
      expect(downloads).toEqual(['board.svg'])
      expect(document.body.querySelector('.workspace-toast:last-child')!.textContent).toContain('This view has no image to export')
      vi.restoreAllMocks()
    })

    it('closes on a click outside and with Esc', async () => {
      await openWorkspace()
      await openMore()
      document.body.querySelector('.workspace-canvas')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      await flushPromises()
      expect(document.body.querySelector('.workspace-menu')).toBeNull()

      await openMore()
      press('Escape')
      await flushPromises()
      expect(document.body.querySelector('.workspace-menu')).toBeNull()
      expect(wrapper.emitted('done')).toBeUndefined()
    })
  })

  describe('modes', () => {
    const modeButtons = () => [...document.body.querySelectorAll<HTMLButtonElement>('.workspace-modes button')]
    const pressedMode = () => modeButtons().find(mode => mode.getAttribute('aria-pressed') === 'true')?.textContent

    function withModes(...modes: ('model' | 'simulate' | 'path')[]) {
      let current = 'model'
      session.modes = modes
      session.mode = vi.fn(() => current)
      session.setMode = vi.fn((mode: string) => { current = mode })
    }

    it('shows no switch with Model only', async () => {
      await openWorkspace()

      expect(modeButtons()).toHaveLength(0)
    })

    it('opens in the slide\'s mode when the session offers it, else in Model', async () => {
      withModes('model', 'path')
      await openWorkspace({ openMode: 'path' })
      expect(session.setMode).toHaveBeenCalledWith('path')
      expect(modeButtons().map(mode => mode.textContent)).toEqual(['Model', 'Path'])
      expect(pressedMode()).toBe('Path')
      wrapper.unmount()

      withModes('model', 'path')
      await openWorkspace({ openMode: 'simulate' })
      expect(session.setMode).toHaveBeenCalledWith('model')
      expect(pressedMode()).toBe('Model')
    })

    it('switches the mode and leaves the source view for a simulation', async () => {
      withModes('model', 'simulate')
      await openWorkspace()
      button('Storm source')!.click()
      await flushPromises()

      modeButtons()[1].click()
      await flushPromises()

      expect(session.setMode).toHaveBeenLastCalledWith('simulate')
      expect(pressedMode()).toBe('Simulate')
      expect(document.body.querySelector('.workspace-source')).toBeNull()
    })

    it('follows a mode the session switched itself', async () => {
      withModes('model', 'simulate')
      await openWorkspace()

      session.setMode!('simulate')
      fire('mode')
      await flushPromises()

      expect(pressedMode()).toBe('Simulate')
    })

  })

  it('goes back where the session can, and only then offers it', async () => {
    let drilledIn = false
    session.canGoBack = vi.fn(() => drilledIn)
    session.goBack = vi.fn(async () => { drilledIn = false })
    const back = () => document.body.querySelector<HTMLButtonElement>('.diagram-workspace button[title="Back"]')
    await openWorkspace()
    expect(back()).toBeNull()

    drilledIn = true
    fire('view')
    await flushPromises()
    back()!.click()
    await flushPromises()

    expect(session.goBack).toHaveBeenCalledOnce()
    expect(back()).toBeNull()
  })

  it('hides and shows the session\'s overlay with its chip', async () => {
    let shown = true
    session.overlay = { label: 'Boundaries', isShown: () => shown, setShown: vi.fn((show: boolean) => { shown = show }) }
    await openWorkspace()
    const chip = () => document.body.querySelector<HTMLButtonElement>('.workspace-chip')!

    expect(chip().textContent).toBe('Boundaries')
    expect(chip().getAttribute('aria-pressed')).toBe('true')
    chip().click()
    await flushPromises()

    expect(session.overlay.setShown).toHaveBeenCalledWith(false)
    expect(chip().getAttribute('aria-pressed')).toBe('false')
  })

  it('puts the data of the running mode bottom-left, after the overlay\'s chip', async () => {
    session.overlay = { label: 'Boundaries', isShown: () => true, setShown: vi.fn() }
    session.modes = ['model', 'path']
    session.mode = vi.fn(() => 'path')
    session.setMode = vi.fn()
    wrapper = mount(DiagramWorkspace, {
      attachTo: document.body,
      props: { open: true, notation, source: SOURCE, file: new DiagramFile('/board.storm', 'storm'), openMode: 'path' },
      slots: { data: `<template #data="{ mode }"><p class="the-data">{{ mode }}</p></template>` },
    })
    await flushPromises()

    const row = document.body.querySelector('.workspace-bottom-left')!
    expect([...row.children].map(child => child.className)).toEqual(['workspace-chip', 'workspace-data-host'])
    expect(row.querySelector('.the-data')?.textContent).toBe('path')

    button('Storm source')!.click()
    await flushPromises()
    expect(document.body.querySelector('.workspace-bottom-left')).toBeNull()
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

  it('marks the tab by the latest edit, even when an older export ends last', async () => {
    const exports: ((source: string | null) => void)[] = []
    session.exportChanges.mockImplementation(() => new Promise(resolve => { exports.push(resolve) }))
    const file = new DiagramFile('/board.storm', 'storm')
    file.loaded(SOURCE)
    await openWorkspace({ file })

    fire('model')
    fire('model')
    exports[1](null)
    exports[0]('title Edited')
    await flushPromises()

    expect(document.body.querySelector('.workspace-tab-dirty')).toBeNull()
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

    it('zooms with the zoom keys, once per press and before the canvas sees them, never the page', async () => {
      session.zoom.mockReturnValue(0.8)
      await openWorkspace()
      const canvasKeys = vi.fn()
      const canvas = document.body.querySelector('.workspace-canvas')!
      canvas.addEventListener('keydown', canvasKeys)

      const presses = [
        press('=', { code: 'Equal', metaKey: true }, canvas),
        press('-', { code: 'Minus', ctrlKey: true }, canvas),
        press('0', { code: 'Digit0', metaKey: true }, canvas),
        press('!', { code: 'Digit1', shiftKey: true }, canvas),
      ]

      expect(session.zoomTo.mock.calls).toEqual([[0.9], [0.75], [1]])
      expect(session.fit).toHaveBeenCalledOnce()
      expect(presses.every(event => event.defaultPrevented)).toBe(true)
      expect(canvasKeys).not.toHaveBeenCalled()
    })

    it('keeps the page from zooming at the panel\'s limit', async () => {
      session.zoom.mockReturnValue(4)
      await openWorkspace()

      const event = press('+', { code: 'Equal', metaKey: true, shiftKey: true })

      expect(event.defaultPrevented).toBe(true)
      expect(session.zoomTo).not.toHaveBeenCalled()
    })

    it('leaves the zoom keys to an input and to a view without zoom', async () => {
      await openWorkspace()
      const input = document.createElement('input')
      document.body.querySelector('.workspace-canvas')!.appendChild(input)

      const typed = [press('!', { code: 'Digit1', shiftKey: true }, input), press('=', { code: 'Equal', metaKey: true }, input)]
      session.zoom.mockReturnValue(null)
      fire('view')
      await flushPromises()
      const withoutZoom = press('=', { code: 'Equal', metaKey: true })

      expect([...typed, withoutZoom].some(event => event.defaultPrevented)).toBe(false)
      expect(session.zoomTo).not.toHaveBeenCalled()
      expect(session.fit).not.toHaveBeenCalled()
    })

    it('sees a text field inside a shadow root (the data simulation\'s variables) as typing', async () => {
      await openWorkspace()
      const host = document.createElement('div')
      document.body.querySelector('.workspace-canvas')!.appendChild(host)
      const editor = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('textarea'))

      const typed = press('!', { code: 'Digit1', shiftKey: true, composed: true }, editor)
      press('Escape', { composed: true }, editor)
      await flushPromises()

      expect(typed.defaultPrevented).toBe(false)
      expect(session.fit).not.toHaveBeenCalled()
      expect(wrapper.emitted('done')).toBeUndefined()
    })

    it('leaves the zoom keys to the browser over the source', async () => {
      await openWorkspace()

      button('Storm source')!.click()
      await flushPromises()
      const event = press('0', { code: 'Digit0', metaKey: true })

      expect(event.defaultPrevented).toBe(false)
      expect(session.zoomTo).not.toHaveBeenCalled()
    })

    it('names the zoom keys on the panel\'s buttons', async () => {
      await openWorkspace()

      expect(button('Fit')!.getAttribute('aria-keyshortcuts')).toBe('Shift+1')
      expect(button('Zoom in')!.getAttribute('aria-keyshortcuts')).toMatch(/^(Meta|Control)\+= (Meta|Control)\+Plus$/)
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
