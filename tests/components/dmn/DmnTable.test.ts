import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'

enableAutoUnmount(afterEach)

const { MockDmnViewer, viewer, MockDmnModeler, modeler, slideEnterCallbacks } = vi.hoisted(() => ({
  MockDmnViewer: vi.fn(),
  viewer: {
    importXML: vi.fn(),
    getViews: vi.fn(),
    open: vi.fn(),
    destroy: vi.fn(),
    getActiveViewer: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
  },
  MockDmnModeler: vi.fn(),
  modeler: {
    importXML: vi.fn(),
    saveXML: vi.fn(),
    getViews: vi.fn(),
    getActiveView: vi.fn(),
    getActiveViewer: vi.fn(),
    open: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
    destroy: vi.fn(),
  },
  slideEnterCallbacks: [] as Array<() => Promise<void> | void>,
}))

vi.mock('dmn-js/lib/Viewer', () => ({ default: MockDmnViewer }))
vi.mock('dmn-js/lib/Modeler', () => ({ default: MockDmnModeler }))
vi.mock('@slidev/client', () => ({
  onSlideEnter: (callback: () => void) => { slideEnterCallbacks.push(callback) },
}))

import DmnTable from '../../../components/dmn/DmnTable.vue'

const TABLE_VIEW = { type: 'decisionTable', element: { id: 'decision1' } }
const TABLE_VIEW_2 = { type: 'decisionTable', element: { id: 'decision2' } }

function mockFetchSuccess(xml = '<definitions></definitions>') {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, text: () => Promise.resolve(xml) })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function mockFetchFailure() {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))
}

// The tile carries the table's classes and font size; the viewer renders into its canvas.
function tableWrapper(wrapper: VueWrapper) {
  return wrapper.find('div.dmn-table-wrapper')
}

function tableCanvas(wrapper: VueWrapper) {
  return wrapper.find('.dmn-table-wrapper .live-diagram-canvas')
}

function giveTableSize(wrapper: VueWrapper) {
  const element = tableCanvas(wrapper).element
  Object.defineProperty(element, 'clientWidth', { value: 800, configurable: true })
  Object.defineProperty(element, 'clientHeight', { value: 500, configurable: true })
}

function mountTable(props: Record<string, unknown> = {}) {
  const wrapper = mount(DmnTable, { props: { dmnFilePath: 'test.dmn', ...props } })
  giveTableSize(wrapper)
  return wrapper
}

// Drains the requestAnimationFrame polyfill (setTimeout 0) and the promise queue.
async function settle() {
  for (let i = 0; i < 4; i++) {
    await new Promise(resolve => setTimeout(resolve, 0))
    await flushPromises()
  }
}

async function enterSlide() {
  await slideEnterCallbacks.at(-1)!()
  await settle()
}

// The library's service in the tile's table view: off until Simulate, which it announces on the view's bus.
const tileSimulation = { active: false }
const tileListeners = new Map<string, (event: unknown) => void>()
const tileServices: Record<string, unknown> = {
  eventBus: { on: (event: string, listener: (event: unknown) => void) => tileListeners.set(event, listener), off: vi.fn() },
  dmnSimulation: {
    toggle: vi.fn(() => {
      tileSimulation.active = !tileSimulation.active
      tileListeners.get('dmnSimulation.toggle')?.({ active: tileSimulation.active })
    }),
    isActive: () => tileSimulation.active,
    isAvailable: () => true,
    getValues: () => ({}),
    setValues: vi.fn(),
  },
}

describe('DmnTable.vue', () => {
  beforeEach(() => {
    tileSimulation.active = false
    slideEnterCallbacks.length = 0
    viewer.importXML.mockResolvedValue(undefined)
    viewer.open.mockResolvedValue(undefined)
    viewer.getViews.mockReturnValue([TABLE_VIEW])
    viewer.getActiveViewer.mockReturnValue({ get: (name: string) => tileServices[name] ?? null })
    MockDmnViewer.mockImplementation(function () { return viewer })
    modeler.importXML.mockResolvedValue(undefined)
    modeler.saveXML.mockResolvedValue({ xml: '<definitions></definitions>' })
    modeler.getViews.mockReturnValue([{ type: 'drd', element: { id: 'Definitions_1' } }, TABLE_VIEW, TABLE_VIEW_2])
    modeler.getActiveView.mockReturnValue({ type: 'drd', element: { id: 'Definitions_1' } })
    const services: Record<string, unknown> = { eventBus: { on: vi.fn(), off: vi.fn() }, selection: { get: () => [] } }
    modeler.getActiveViewer.mockReturnValue({ get: (name: string) => services[name] })
    modeler.open.mockResolvedValue(undefined)
    MockDmnModeler.mockImplementation(function () { return modeler })
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('shows a loading state while the file is fetched', async () => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise(() => {})))
    const wrapper = mountTable()
    await settle()

    expect(wrapper.text()).toContain('Loading DMN diagram...')
  })

  it('defaults the box height to 500px when height is auto', () => {
    mockFetchSuccess()
    const wrapper = mountTable()

    expect((wrapper.element as HTMLElement).style.height).toBe('500px')
  })

  it('uses the given height for the box', () => {
    mockFetchSuccess()
    const wrapper = mountTable({ height: '700px', width: '600px' })

    expect((wrapper.element as HTMLElement).style.height).toBe('700px')
    expect((wrapper.element as HTMLElement).style.width).toBe('600px')
  })

  it('renders the decision table into the tile', async () => {
    mockFetchSuccess('<definitions id="table"></definitions>')
    const wrapper = mountTable()
    await settle()

    expect(MockDmnViewer).toHaveBeenCalledWith(expect.objectContaining({ container: tableCanvas(wrapper).element, drd: { drdRenderer: {} } }))
    expect(viewer.importXML).toHaveBeenCalledWith('<definitions id="table"></definitions>')
    expect(viewer.open).toHaveBeenCalledWith(TABLE_VIEW)
    expect(wrapper.text()).not.toContain('Loading')
  })

  it('waits until the slide gives the table a size', async () => {
    mockFetchSuccess()
    const wrapper = mount(DmnTable, { props: { dmnFilePath: 'test.dmn' } })
    await settle()
    expect(MockDmnViewer).not.toHaveBeenCalled()

    giveTableSize(wrapper)
    await settle()

    expect(viewer.open).toHaveBeenCalledWith(TABLE_VIEW)
  })

  it('does not render again when the slide is entered after mounting', async () => {
    const fetchMock = mockFetchSuccess()
    mountTable()
    await settle()

    await enterSlide()

    expect(MockDmnViewer).toHaveBeenCalledOnce()
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it('shows an error when the file cannot be fetched', async () => {
    mockFetchFailure()
    const wrapper = mountTable()
    await settle()

    expect(wrapper.text()).toContain('Failed to load DMN')
  })

  it('retries after an error when the slide is entered again', async () => {
    mockFetchFailure()
    const wrapper = mountTable()
    await settle()
    expect(wrapper.text()).toContain('Failed to load DMN')

    mockFetchSuccess()
    await enterSlide()

    expect(viewer.importXML).toHaveBeenCalled()
    expect(wrapper.text()).not.toContain('Failed to load DMN')
  })

  it('shows an error when the file has no decision table', async () => {
    viewer.getViews.mockReturnValue([{ type: 'drd' }])
    mockFetchSuccess()
    const wrapper = mountTable()
    await settle()

    expect(wrapper.text()).toContain('No decision table view found')
  })

  it('opens the decision table selected by decisionId', async () => {
    viewer.getViews.mockReturnValue([TABLE_VIEW, TABLE_VIEW_2])
    mockFetchSuccess()
    mountTable({ decisionId: 'decision2' })
    await settle()

    expect(viewer.open).toHaveBeenCalledWith(TABLE_VIEW_2)
  })

  it('opens the first decision table without a decisionId', async () => {
    viewer.getViews.mockReturnValue([TABLE_VIEW, TABLE_VIEW_2])
    mockFetchSuccess()
    mountTable()
    await settle()

    expect(viewer.open).toHaveBeenCalledWith(TABLE_VIEW)
  })

  it('hides the "View DRD" button and annotations by default', () => {
    mockFetchSuccess()
    const classes = tableWrapper(mountTable()).classes()

    expect(classes).toContain('hide-drd-button')
    expect(classes).toContain('hide-annotations')
  })

  it('keeps the "View DRD" button when showDrdButton is true', () => {
    mockFetchSuccess()

    expect(tableWrapper(mountTable({ showDrdButton: true })).classes()).not.toContain('hide-drd-button')
  })

  it('keeps the annotations when showAnnotations is true', () => {
    mockFetchSuccess()

    expect(tableWrapper(mountTable({ showAnnotations: true })).classes()).not.toContain('hide-annotations')
  })

  it('uses the light theme while the deck is light', () => {
    mockFetchSuccess()

    expect(tableWrapper(mountTable()).classes()).not.toContain('dmn-theme-dark')
  })

  it('follows the deck into the dark theme', async () => {
    mockFetchSuccess()
    const wrapper = mountTable()

    document.documentElement.classList.add('dark')
    await nextTick()

    expect(tableWrapper(wrapper).classes()).toContain('dmn-theme-dark')
  })

  it('stays light on a dark deck with theme="light"', () => {
    mockFetchSuccess()
    document.documentElement.classList.add('dark')

    expect(tableWrapper(mountTable({ theme: 'light' })).classes()).not.toContain('dmn-theme-dark')
  })

  it('draws the table in the dark theme', () => {
    mockFetchSuccess()

    expect(tableWrapper(mountTable({ theme: 'dark' })).classes()).toContain('dmn-theme-dark')
  })

  it('exposes the font size as a CSS variable on the table wrapper', () => {
    mockFetchSuccess()
    const element = tableWrapper(mountTable({ fontSize: '16px' })).element as HTMLElement

    expect(element.style.getPropertyValue('--dmn-table-font-size')).toBe('16px')
  })

  it('destroys the viewer on unmount', async () => {
    mockFetchSuccess()
    const wrapper = mountTable()
    await settle()
    expect(viewer.destroy).not.toHaveBeenCalled()

    wrapper.unmount()

    expect(viewer.destroy).toHaveBeenCalledOnce()
  })

  it('drops its card with frame="none"', async () => {
    const wrapper = mountTable({ frame: 'none' })

    expect(wrapper.classes()).toContain('diagram-tile--frameless')
    expect(wrapper.classes()).not.toContain('diagram-tile--card')
  })

  it('offers Simulate on the tile, off until clicked, with the simulation in the table view', async () => {
    mockFetchSuccess()
    const wrapper = mountTable()
    await settle()

    expect(MockDmnViewer.mock.lastCall![0].common.dmnSimulation.active).toBe(false)
    const simulate = wrapper.find('.diagram-modeler-bottom-left .simulation-switch')
    expect(simulate.text()).toBe('Simulate')
    await simulate.trigger('click')

    expect(tileServices.dmnSimulation).toMatchObject({ toggle: expect.any(Function) })
    expect((tileServices.dmnSimulation as { toggle: ReturnType<typeof vi.fn> }).toggle).toHaveBeenCalled()
  })

  describe('Open', () => {
    async function open(props: Record<string, unknown> = {}) {
      mockFetchSuccess()
      const wrapper = mountTable(props)
      await settle()
      await wrapper.find('button[title="Open"]').trigger('click')
      await settle()
      return wrapper
    }

    it('opens the DMN modeler in the workspace on the table the tile shows', async () => {
      viewer.getViews.mockReturnValue([TABLE_VIEW, TABLE_VIEW_2])
      await open({ decisionId: 'decision2' })

      expect(MockDmnModeler).toHaveBeenCalledWith(expect.objectContaining({ container: document.body.querySelector('.diagram-workspace .workspace-canvas') }))
      expect(modeler.open).toHaveBeenCalledWith(TABLE_VIEW_2)
    })

    it('opens the first table without a decisionId', async () => {
      await open()

      expect(modeler.open).toHaveBeenCalledWith(TABLE_VIEW)
    })

    it('opens without a mode switch, the simulation in the state the tile is in', async () => {
      await open()

      expect(document.body.querySelector('.workspace-modes')).toBeNull()
      expect(MockDmnModeler.mock.lastCall![0].common.dmnSimulation.active).toBe(false)
    })

    it('opens with the simulation on after Simulate on the tile', async () => {
      mockFetchSuccess()
      const wrapper = mountTable()
      await settle()
      await wrapper.find('.simulation-switch').trigger('click')

      await wrapper.find('button[title="Open"]').trigger('click')
      await settle()

      expect(MockDmnModeler.mock.lastCall![0].common.dmnSimulation.active).toBe(true)
    })

    it('puts the workspace on the dark table theme with theme="dark"', async () => {
      await open({ theme: 'dark' })

      expect(document.body.querySelector('.diagram-workspace')!.classList).toContain('dmn-theme-dark')
    })
  })
})
