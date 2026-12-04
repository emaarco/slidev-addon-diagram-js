import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type VueWrapper, flushPromises, mount } from '@vue/test-utils'

const { mockViewerImport, mockSaveSVG, mockViewerDestroy, MockViewer, mockModelerImport, mockModelerExport, mockModelerDestroy, MockModeler } = vi.hoisted(() => ({
  mockViewerImport: vi.fn(),
  mockSaveSVG: vi.fn(),
  mockViewerDestroy: vi.fn(),
  MockViewer: vi.fn(),
  mockModelerImport: vi.fn(),
  mockModelerExport: vi.fn(),
  mockModelerDestroy: vi.fn(),
  MockModeler: vi.fn(),
}))

vi.mock('@miragon/wardley-renderer', () => ({ Viewer: MockViewer, Modeler: MockModeler }))
import { fakeDiagramServices } from '../../src/shared/fakeDiagramJs'

vi.mock('@slidev/client', () => ({ onSlideEnter: vi.fn() }))

import WardleyMapModeler from '../../../components/wardley-maps/WardleyMapModeler.vue'
import type { TileFrame } from '../../../src/shared/lib/TileFrame'

const SAMPLE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="50" height="50"/></svg>'
const FILE_SOURCE = 'title Tea Shop\ncomponent Kettle [0.43, 0.35]'
const EDITED_SOURCE = 'title Tea Shop\ncomponent Kettle [0.43, 0.35]\ncomponent Power [0.1, 0.71]'

function mockFetchSuccess(source = FILE_SOURCE) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    text: () => Promise.resolve(source),
  }))
}

function findButton(label: string): HTMLButtonElement | undefined {
  return [...document.body.querySelectorAll('button')].find(button => button.textContent?.includes(label))
}

describe('WardleyMapModeler.vue', () => {
  let wrapper: VueWrapper

  function mountModeler(props: { wardleyMapFilePath?: string, theme?: 'light' | 'dark', frame?: TileFrame } = { wardleyMapFilePath: 'tea-shop.owm' }) {
    wrapper = mount(WardleyMapModeler, { attachTo: document.body, props })
  }

  beforeEach(() => {
    mockSaveSVG.mockResolvedValue({ svg: SAMPLE_SVG })
    MockViewer.mockImplementation(function () {
      return { importDSL: mockViewerImport, saveSVG: mockSaveSVG, destroy: mockViewerDestroy }
    })
    mockModelerExport.mockReturnValue(FILE_SOURCE)
    MockModeler.mockImplementation(function () {
      return { get: fakeDiagramServices().get, importDSL: mockModelerImport, exportDSL: mockModelerExport, destroy: mockModelerDestroy }
    })

    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    wrapper.unmount()
  })

  it('shows a preview of the file with an Open button', async () => {
    mockFetchSuccess()

    mountModeler()
    await flushPromises()

    expect(mockViewerImport).toHaveBeenCalledWith(FILE_SOURCE)
    expect(wrapper.html()).toContain('<svg')
    expect(findButton('Open')).toBeDefined()
  })

  it('uses the default size of the other modelers', async () => {
    mockFetchSuccess()

    mountModeler()
    await flushPromises()

    const style = wrapper.find('.diagram-modeler').attributes('style')
    expect(style).toContain('width: 100%')
    expect(style).toContain('height: 500px')
  })

  it('starts from a blank diagram without fetching when no file is given', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)

    mountModeler({})
    await flushPromises()

    expect(fetchSpy).not.toHaveBeenCalled()
    expect(mockViewerImport).toHaveBeenCalledWith('title New Map')
    expect(findButton('Open')).toBeDefined()
  })

  it('opens the modeler with the file content', async () => {
    mockFetchSuccess()
    mountModeler()
    await flushPromises()

    findButton('Open')!.click()
    await flushPromises()

    expect(MockModeler).toHaveBeenCalledOnce()
    expect(mockModelerImport).toHaveBeenCalledWith(FILE_SOURCE)
  })

  it('mounts the modeler into the workspace window', async () => {
    mockFetchSuccess()
    mountModeler()
    await flushPromises()

    findButton('Open')!.click()
    await flushPromises()

    const [{ container }] = MockModeler.mock.calls[0]
    expect(container.closest('.diagram-workspace')).not.toBeNull()
    expect(document.body.contains(container)).toBe(true)
  })

  it('shows the edited diagram in the preview after closing and destroys the modeler', async () => {
    mockFetchSuccess()
    mountModeler()
    await flushPromises()

    findButton('Open')!.click()
    await flushPromises()
    mockModelerExport.mockReturnValue(EDITED_SOURCE)
    findButton('Done')!.click()
    await flushPromises()

    expect(mockViewerImport).toHaveBeenLastCalledWith(EDITED_SOURCE)
    expect(mockModelerDestroy).toHaveBeenCalledOnce()
  })

  it('keeps the preview when the modeler closes without edits', async () => {
    mockFetchSuccess()
    mountModeler()
    await flushPromises()
    const rendersBeforeEditing = mockViewerImport.mock.calls.length

    findButton('Open')!.click()
    await flushPromises()
    findButton('Done')!.click()
    await flushPromises()

    expect(mockViewerImport).toHaveBeenCalledTimes(rendersBeforeEditing)
  })
  it('opens a dark modeler canvas with theme="dark"', async () => {
    mockFetchSuccess()
    mountModeler({ wardleyMapFilePath: 'tea-shop.owm', theme: 'dark' })
    await flushPromises()

    findButton('Open')!.click()
    await flushPromises()

    const [{ container }] = MockModeler.mock.calls[0]
    expect(container.getAttribute('data-cd-theme')).toBe('dark')
  })

  it('opens a dark modeler canvas while the deck is dark', async () => {
    mockFetchSuccess()
    document.documentElement.classList.add('dark')
    mountModeler()
    await flushPromises()

    findButton('Open')!.click()
    await flushPromises()

    const [{ container }] = MockModeler.mock.calls[0]
    expect(container.getAttribute('data-cd-theme')).toBe('dark')
  })

  it('keeps the modeler canvas light while the deck is light', async () => {
    mockFetchSuccess()
    mountModeler()
    await flushPromises()

    findButton('Open')!.click()
    await flushPromises()

    const [{ container }] = MockModeler.mock.calls[0]
    expect(container.hasAttribute('data-cd-theme')).toBe(false)
  })

  it('drops its card with frame="none"', async () => {
    mountModeler({ wardleyMapFilePath: 'tea-shop.owm', frame: 'none' })

    expect(wrapper.classes()).toContain('diagram-tile--frameless')
    expect(wrapper.classes()).not.toContain('diagram-tile--card')
  })
})
