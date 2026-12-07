import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'

enableAutoUnmount(afterEach)

const { MockDmnViewer, viewer, viewerCanvas, MockDmnModeler, modeler, modelerCanvas } = vi.hoisted(() => {
  const viewerCanvas = { resized: vi.fn(), viewbox: vi.fn() }
  const modelerCanvas = { resized: vi.fn(), viewbox: vi.fn(), zoom: vi.fn(() => 1) }
  return {
    MockDmnViewer: vi.fn(),
    viewerCanvas,
    viewer: {
      importXML: vi.fn(),
      getViews: vi.fn(),
      open: vi.fn(),
      getActiveViewer: vi.fn(),
      on: vi.fn(),
      off: vi.fn(),
      destroy: vi.fn(),
    },
    MockDmnModeler: vi.fn(),
    modelerCanvas,
    modeler: {
      importXML: vi.fn(),
      saveXML: vi.fn(),
      getActiveViewer: vi.fn(),
      getActiveView: vi.fn(),
      getViews: vi.fn(),
      getDefinitions: vi.fn(),
      open: vi.fn(),
      on: vi.fn(),
      off: vi.fn(),
      destroy: vi.fn(),
    },
  }
})

vi.mock('dmn-js/lib/Viewer', () => ({ default: MockDmnViewer }))
vi.mock('dmn-js/lib/Modeler', () => ({ default: MockDmnModeler }))
vi.mock('../../../src/dmn/engines/camunda', () => ({
  camundaEngine: { drdModules: ['MODULE'], moddleExtensions: { camunda: {} } },
}))
vi.mock('@slidev/client', () => ({ onSlideEnter: vi.fn() }))

import DmnSimulationModule from '@emaarco/dmn-js-simulation'
import DmnModeler from '../../../components/dmn/DmnModeler.vue'

const DRD_VIEW = { type: 'drd' }
const ORIGINAL_XML = '<definitions id="orig"></definitions>'
const CHANGED_XML = '<definitions id="changed"></definitions>'

function mockFetchSuccess(xml = ORIGINAL_XML) {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, text: () => Promise.resolve(xml) })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function mockFetchFailure() {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))
}

function givePreviewSize(wrapper: VueWrapper) {
  const element = wrapper.find('.live-diagram-canvas').element
  Object.defineProperty(element, 'clientWidth', { value: 800, configurable: true })
  Object.defineProperty(element, 'clientHeight', { value: 500, configurable: true })
}

function mountModeler(props: Record<string, unknown> = { dmnFilePath: 'test.dmn' }) {
  const wrapper = mount(DmnModeler, { props })
  givePreviewSize(wrapper)
  return wrapper
}

// Drains the requestAnimationFrame polyfill (setTimeout 0), nextTick and the promise queue.
async function settle() {
  for (let i = 0; i < 6; i++) {
    await new Promise(resolve => setTimeout(resolve, 0))
    await flushPromises()
  }
}

function bodyButton(title: string): HTMLButtonElement | undefined {
  return [...document.body.querySelectorAll('button')].find(button => button.title === title)
}

async function clickBodyButton(title: string) {
  bodyButton(title)!.click()
  await settle()
}

const DONE = 'Back to the slide (Esc)'

async function openModeler(wrapper: VueWrapper) {
  await wrapper.find('button[title="Open"]').trigger('click')
  await settle()
}

function propertiesAside(): HTMLElement {
  return document.body.querySelector<HTMLElement>('.diagram-modeler-properties-panel')!.parentElement!
}

function modelerOptions(): any {
  return MockDmnModeler.mock.calls[0][0]
}

// The tile's DRD view: its canvas and the library's service, which announces a toggle on the view's bus and holds the
// input data's values by id.
const drdSimulation = { active: false, available: true, values: {} as Record<string, string> }
const drdListeners = new Map<string, (event: unknown) => void>()
const drdServices: Record<string, unknown> = {
  get canvas() { return viewerCanvas },
  eventBus: { on: (event: string, listener: (event: unknown) => void) => drdListeners.set(event, listener), off: vi.fn() },
  dmnSimulation: {
    toggle: vi.fn(() => {
      drdSimulation.active = !drdSimulation.active
      drdListeners.get('dmnSimulation.toggle')?.({ active: drdSimulation.active })
    }),
    isActive: () => drdSimulation.active,
    isAvailable: () => drdSimulation.available,
    getValues: () => drdSimulation.values,
    setValues: vi.fn(),
  },
}

describe('DmnModeler.vue', () => {
  beforeEach(() => {
    viewer.importXML.mockResolvedValue(undefined)
    viewer.open.mockResolvedValue(undefined)
    viewer.getViews.mockReturnValue([DRD_VIEW])
    drdSimulation.active = false
    drdSimulation.available = true
    drdSimulation.values = { InputData_Season: '', InputData_Guests: '' }
    viewer.getActiveViewer.mockReturnValue({ get: (name: string) => drdServices[name] ?? null })
    MockDmnViewer.mockImplementation(function () { return viewer })

    modeler.importXML.mockResolvedValue(undefined)
    modeler.saveXML.mockResolvedValue({ xml: ORIGINAL_XML })
    const modelerServices: Record<string, unknown> = { canvas: modelerCanvas, eventBus: { on: vi.fn(), off: vi.fn() }, selection: { get: () => [] } }
    modeler.getActiveViewer.mockReturnValue({ get: (name: string) => modelerServices[name] })
    modeler.getActiveView.mockReturnValue({ type: 'drd', element: { id: 'Definitions_1' } })
    modeler.getViews.mockReturnValue([DRD_VIEW])
    modeler.getDefinitions.mockReturnValue({ id: 'Definitions_1', name: 'Dinner' })
    MockDmnModeler.mockImplementation(function () { return modeler })

    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('shows a loading state while the file is fetched', async () => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise(() => {})))
    const wrapper = mountModeler()
    await flushPromises()

    expect(wrapper.text()).toContain('Loading DMN diagram...')
    expect(wrapper.find('button[title="Open"]').exists()).toBe(false)
  })

  it('renders the DRD preview after a successful load', async () => {
    mockFetchSuccess()
    const wrapper = mountModeler()
    await settle()

    expect(MockDmnViewer).toHaveBeenCalledWith(expect.objectContaining({ container: wrapper.find('.live-diagram-canvas').element, drd: expect.objectContaining({ drdRenderer: {} }) }))
    expect(viewer.importXML).toHaveBeenCalledWith(ORIGINAL_XML)
    expect(viewer.open).toHaveBeenCalledWith(DRD_VIEW)
    expect(wrapper.find('button[title="Open"]').exists()).toBe(true)
  })

  it('keeps a small DRD at native size instead of enlarging it to fill the card', async () => {
    viewerCanvas.viewbox.mockImplementation((box?: unknown) => box ? undefined : {
      inner: { x: 0, y: 0, width: 100, height: 100 },
      outer: { width: 1000, height: 1000 },
    })
    mockFetchSuccess()
    mountModeler()
    await settle()

    expect(viewerCanvas.viewbox).toHaveBeenLastCalledWith({ x: -450, y: -450, width: 1000, height: 1000 })
  })

  it('sizes its box with the width and height props', () => {
    mockFetchSuccess()
    const wrapper = mountModeler({ dmnFilePath: 'test.dmn', width: '640px', height: '320px' })

    expect((wrapper.element as HTMLElement).style.width).toBe('640px')
    expect((wrapper.element as HTMLElement).style.height).toBe('320px')
  })

  it('uses the light theme while the deck is light', () => {
    mockFetchSuccess()

    expect(mountModeler().classes()).not.toContain('dmn-theme-dark')
  })

  it('uses the dark theme while the deck is dark', () => {
    mockFetchSuccess()
    document.documentElement.classList.add('dark')

    expect(mountModeler().classes()).toContain('dmn-theme-dark')
  })

  it('draws the DRD preview in the dark theme', () => {
    mockFetchSuccess()

    expect(mountModeler({ dmnFilePath: 'test.dmn', theme: 'dark' }).classes()).toContain('dmn-theme-dark')
  })

  it('shows an error on fetch failure', async () => {
    mockFetchFailure()
    const wrapper = mountModeler()
    await settle()

    expect(wrapper.text()).toContain('Failed to load DMN')
    expect(wrapper.find('button[title="Open"]').exists()).toBe(false)
  })

  it('previews a blank diagram when no dmnFilePath is given', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    mountModeler({})
    await settle()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(viewer.importXML).toHaveBeenCalledWith(expect.stringContaining('New Decision Model'))
  })

  it('opens the workspace with the loaded XML when Open is clicked', async () => {
    mockFetchSuccess()
    const wrapper = mountModeler()
    await settle()

    await openModeler(wrapper)

    const canvas = document.body.querySelector('.diagram-workspace .workspace-canvas')
    expect(canvas).not.toBeNull()
    expect(modelerOptions()).toMatchObject({ container: canvas, drd: { drdRenderer: {} } })
    expect(modeler.importXML).toHaveBeenCalledWith(ORIGINAL_XML)
    expect(bodyButton('Properties')).toBeUndefined()
    expect([...document.body.querySelectorAll('.workspace-location-step')].map(step => step.textContent)).toEqual(['test.dmn', 'Dinner'])
  })

  it('simulates the tile\'s DRD: Simulate first in its bottom-left row, the library on the DRD view', async () => {
    mockFetchSuccess()
    const wrapper = mountModeler()
    await settle()

    expect(MockDmnViewer.mock.lastCall![0].drd.additionalModules).toEqual([DmnSimulationModule.decisionRequirementsDiagram])
    expect(MockDmnViewer.mock.lastCall![0].common.dmnSimulation).toMatchObject({ active: false, badgeLabel: 'named', badgeAlign: 'center' })
    const simulate = wrapper.find('.diagram-modeler-bottom-left .simulation-switch')
    expect(simulate.text()).toBe('Simulate')

    await simulate.trigger('click')

    expect(wrapper.find('.simulation-switch').text()).toBe('Stop')
    expect(wrapper.find('.decision-simulation-inputs .decision-simulation-inputs-host').exists()).toBe(true)
  })

  it('offers no Simulate on a DRD the library cannot simulate (no decision or no input data)', async () => {
    drdSimulation.available = false
    mockFetchSuccess()
    const wrapper = mountModeler()
    await settle()

    expect(wrapper.find('.simulation-switch').exists()).toBe(false)
  })

  it('opens the workspace with the simulation in the tile\'s state, on the DRD and the tables, without a mode switch', async () => {
    mockFetchSuccess()
    const wrapper = mountModeler()
    await settle()
    await wrapper.find('.simulation-switch').trigger('click')

    await openModeler(wrapper)

    expect(modelerOptions().common.dmnSimulation.active).toBe(true)
    expect(modelerOptions().drd.additionalModules).toEqual([DmnSimulationModule.decisionRequirementsDiagram])
    expect(modelerOptions().decisionTable.additionalModules).toEqual([DmnSimulationModule.decisionTable])
    expect(document.body.querySelector('.workspace-modes')).toBeNull()
  })

  it('carries the DRD\'s values into the workspace on Open and back to the tile on Done', async () => {
    mockFetchSuccess()
    const wrapper = mountModeler()
    await settle()
    drdSimulation.values = { InputData_Season: 'Fall', InputData_Guests: '' }
    const workspaceValues = { InputData_Season: '', InputData_Guests: '' }
    const workspaceSimulation = { ...drdServices.dmnSimulation as object, getValues: () => workspaceValues, setValues: vi.fn((values: object) => Object.assign(workspaceValues, values)) }
    const workspaceServices: Record<string, unknown> = {
      canvas: modelerCanvas, eventBus: { on: vi.fn(), off: vi.fn() }, selection: { get: () => [] }, dmnSimulation: workspaceSimulation,
    }
    modeler.getActiveViewer.mockReturnValue({ get: (name: string) => workspaceServices[name] })

    await openModeler(wrapper)
    expect(workspaceSimulation.setValues).toHaveBeenCalledWith({ InputData_Season: 'Fall', InputData_Guests: '' })

    workspaceValues.InputData_Guests = '4'
    await clickBodyButton(DONE)
    expect((drdServices.dmnSimulation as { setValues: ReturnType<typeof vi.fn> }).setValues)
      .toHaveBeenLastCalledWith({ InputData_Season: 'Fall', InputData_Guests: '4' })
  })

  it('opens the modeler in the dark theme with theme="dark"', async () => {
    mockFetchSuccess()
    const wrapper = mountModeler({ dmnFilePath: 'test.dmn', theme: 'dark' })
    await settle()

    await openModeler(wrapper)

    expect(modelerOptions().drd.drdRenderer).toEqual({ defaultFillColor: 'transparent', defaultStrokeColor: '#e6e6e6', defaultLabelColor: '#e6e6e6' })
    expect(document.body.querySelector('.diagram-workspace')!.classList).toContain('diagram-theme-dark')
    expect(document.body.querySelector('.diagram-workspace')!.classList).toContain('dmn-theme-dark')
  })

  it('nests the Camunda properties panel config under the drd key', async () => {
    mockFetchSuccess()
    const wrapper = mountModeler({ dmnFilePath: 'test.dmn', engine: 'camunda' })
    await settle()

    await openModeler(wrapper)

    const panel = document.body.querySelector('.diagram-modeler-properties-panel')
    expect(panel).not.toBeNull()
    expect(modelerOptions().drd).toEqual({
      drdRenderer: {},
      additionalModules: ['MODULE', DmnSimulationModule.decisionRequirementsDiagram],
      propertiesPanel: { parent: panel },
    })
    expect(modelerOptions().moddleExtensions).toEqual({ camunda: {} })
  })

  it('opens with the properties panel expanded when asked to and toggles it', async () => {
    mockFetchSuccess()
    const wrapper = mountModeler({ dmnFilePath: 'test.dmn', engine: 'camunda', propertiesPanelOpen: true })
    await settle()
    await openModeler(wrapper)
    expect(propertiesAside().style.display).toBe('')
    modelerCanvas.resized.mockClear()

    await clickBodyButton('Properties')

    expect(propertiesAside().style.display).toBe('none')
    expect(modelerCanvas.resized).toHaveBeenCalledOnce()

    await clickBodyButton('Properties')

    expect(propertiesAside().style.display).toBe('')
  })

  it('saves and re-renders the preview when the model changed on Done', async () => {
    mockFetchSuccess()
    const wrapper = mountModeler()
    await settle()
    await openModeler(wrapper)
    modeler.saveXML.mockResolvedValue({ xml: CHANGED_XML })

    await clickBodyButton(DONE)

    expect(modeler.saveXML).toHaveBeenCalledWith({ format: true })
    expect(modeler.destroy).toHaveBeenCalledOnce()
    expect(document.body.querySelector('.workspace-canvas')).toBeNull()
    expect(MockDmnViewer).toHaveBeenCalledTimes(2)
    expect(viewer.importXML).toHaveBeenLastCalledWith(CHANGED_XML)
  })

  it('opens the modeler with the edited XML the next time', async () => {
    mockFetchSuccess()
    const wrapper = mountModeler()
    await settle()
    await openModeler(wrapper)
    modeler.saveXML.mockResolvedValue({ xml: CHANGED_XML })
    await clickBodyButton(DONE)

    await openModeler(wrapper)

    expect(modeler.importXML).toHaveBeenLastCalledWith(CHANGED_XML)
  })

  it('does not re-render the preview when nothing changed on Done', async () => {
    mockFetchSuccess()
    const wrapper = mountModeler()
    await settle()
    await openModeler(wrapper)

    await clickBodyButton(DONE)

    expect(modeler.destroy).toHaveBeenCalledOnce()
    expect(MockDmnViewer).toHaveBeenCalledOnce()
  })

  it('keeps the preview when saving the edited model fails', async () => {
    mockFetchSuccess()
    const wrapper = mountModeler()
    await settle()
    await openModeler(wrapper)
    modeler.saveXML.mockRejectedValue(new Error('save failed'))

    await clickBodyButton(DONE)

    expect(modeler.destroy).toHaveBeenCalledOnce()
    expect(MockDmnViewer).toHaveBeenCalledOnce()
    expect(document.body.querySelector('.workspace-canvas')).toBeNull()
  })

  it('destroys the open modeler and the preview viewer on unmount', async () => {
    mockFetchSuccess()
    const wrapper = mountModeler()
    await settle()
    await openModeler(wrapper)

    wrapper.unmount()

    expect(modeler.destroy).toHaveBeenCalledOnce()
    expect(viewer.destroy).toHaveBeenCalledOnce()
  })

  it('drops its card with frame="none"', async () => {
    const wrapper = mountModeler({ dmnFilePath: 'test.dmn', frame: 'none' })

    expect(wrapper.classes()).toContain('diagram-tile--frameless')
    expect(wrapper.classes()).not.toContain('diagram-tile--card')
  })
})
