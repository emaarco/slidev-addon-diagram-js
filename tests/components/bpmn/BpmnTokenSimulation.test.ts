import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { nextTick } from 'vue'

vi.mock('bpmn-js/lib/Viewer', async () => ({ default: (await import('../../src/bpmn/fakeBpmnJs')).FakeBpmnViewer }))
vi.mock('bpmn-js/lib/Modeler', async () => ({ default: (await import('../../src/bpmn/fakeBpmnJs')).FakeBpmnModeler }))
vi.mock('bpmn-js-token-simulation/lib/viewer', () => ({ default: 'token-simulation-viewer' }))
vi.mock('bpmn-js-token-simulation', () => ({ default: 'token-simulation-modeler' }))
vi.mock('@emaarco/bpmn-js-data-simulation', async importOriginal => ({
  ...await importOriginal<object>(),
  default: 'data-simulation',
  PathSimulationModule: 'path-simulation',
}))
vi.mock('../../../src/bpmn/engines/zeebe', () => ({
  zeebeEngine: { additionalModules: ['zeebe-module'], moddleExtensions: { zeebe: { name: 'zeebe' } }, supportsTransactionBoundaries: false },
}))
vi.mock('../../../src/bpmn/engines/camunda7', () => ({
  camunda7Engine: { additionalModules: ['camunda7-module'], moddleExtensions: { camunda: { name: 'camunda' } }, supportsTransactionBoundaries: true },
}))

const { slideEnterCallbacks } = vi.hoisted(() => ({ slideEnterCallbacks: [] as Array<() => Promise<void>> }))

vi.mock('@slidev/client', () => ({
  onSlideEnter: (callback: () => Promise<void>) => slideEnterCallbacks.push(callback),
}))

import BpmnTokenSimulation from '../../../components/bpmn/BpmnTokenSimulation.vue'
import { bpmnJs, SMALL_DIAGRAM } from '../../src/bpmn/fakeBpmnJs'

enableAutoUnmount(afterEach)

const BPMN_XML = '<definitions id="newsletter"></definitions>'
const SCENARIOS = {
  scenarios: [
    { id: 'small-order', name: 'Small order', variables: { orderTotal: 1290 } },
    { id: 'large-order', name: 'Large order', variables: { orderTotal: 6890 } },
  ],
}

function mockFetchFiles(files: Record<string, string>) {
  const fetchMock = vi.fn().mockImplementation((url: string) => {
    const path = Object.keys(files).find(file => url.endsWith(`/${file}`))
    return Promise.resolve(path === undefined
      ? { ok: false, status: 404 }
      : { ok: true, text: () => Promise.resolve(files[path]) })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function mockFetchSuccess() {
  return mockFetchFiles({ 'test.bpmn': BPMN_XML })
}

function giveSize(element: Element, width: number, height: number) {
  Object.defineProperty(element, 'clientWidth', { value: width, configurable: true })
  Object.defineProperty(element, 'clientHeight', { value: height, configurable: true })
}

function mountSimulation(props: Record<string, unknown> = {}, canvasWidth = 800) {
  const wrapper = mount(BpmnTokenSimulation, { attachTo: document.body, props: { bpmnFilePath: 'test.bpmn', ...props } })
  giveSize(wrapper.find('.live-diagram-canvas').element, canvasWidth, 500)
  return wrapper
}

async function settle() {
  for (let i = 0; i < 3; i++) {
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))
  }
}

async function mountAndRender(props?: Record<string, unknown>, canvasWidth?: number) {
  const wrapper = mountSimulation(props, canvasWidth)
  await settle()
  return wrapper
}

function button(title: string): HTMLButtonElement | null {
  return document.body.querySelector(`button[title="${title}"]`)
}

const OPEN = 'Open'
const DONE = 'Back to the slide (Esc)'

async function openWorkspace() {
  button(OPEN)!.click()
  await nextTick()
  await settle()
}

function workspace(): Element | null {
  return document.body.querySelector('.diagram-workspace')
}

describe('BpmnTokenSimulation.vue', () => {
  beforeEach(() => {
    bpmnJs.reset()
    slideEnterCallbacks.length = 0
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  describe('inline viewer', () => {
    it('shows the loading state and no Open until the diagram is rendered', () => {
      mockFetchSuccess()

      const wrapper = mountSimulation()

      expect(wrapper.text()).toContain('Loading BPMN diagram...')
      expect(button(OPEN)).toBeNull()
    })

    it('defaults to full width and a 500px height for height="auto"', () => {
      mockFetchSuccess()

      const root = mountSimulation().element as HTMLDivElement

      expect(root.style.width).toBe('100%')
      expect(root.style.height).toBe('500px')
    })

    it('applies the width and height props to the root only', () => {
      mockFetchSuccess()

      const wrapper = mountSimulation({ width: '90%', height: '700px' })

      const root = wrapper.element as HTMLDivElement
      const liveDiagram = wrapper.find('.live-diagram').element as HTMLDivElement
      expect(root.style.width).toBe('90%')
      expect(root.style.height).toBe('700px')
      expect(liveDiagram.style.width).toBe('100%')
      expect(liveDiagram.style.height).toBe('100%')
    })

    it('renders the fetched file in a fitted token simulation viewer', async () => {
      const fetchMock = mockFetchSuccess()

      const wrapper = await mountAndRender()

      const canvas = wrapper.find('.live-diagram-canvas').element
      expect(fetchMock).toHaveBeenCalledWith(`${window.location.origin}/test.bpmn`)
      expect(bpmnJs.viewers).toHaveLength(1)
      expect(bpmnJs.lastViewer().options.container).toBe(canvas)
      expect(bpmnJs.lastViewer().options.additionalModules).toContain('token-simulation-viewer')
      expect(bpmnJs.lastViewer().options).not.toHaveProperty('dataSimulation')
      expect(bpmnJs.lastViewer().importXML).toHaveBeenCalledWith(BPMN_XML)
      expect(bpmnJs.lastViewer().fittedViewbox()).toBeDefined()
      expect(wrapper.text()).not.toContain('Loading BPMN diagram...')
    })

    it('switches the tile\'s simulation on and off with Simulate bottom-left, its controls next to it', async () => {
      mockFetchSuccess()
      const wrapper = await mountAndRender()
      const simulate = wrapper.find('.diagram-modeler-bottom-left .token-simulation-switch')
      expect(simulate.text()).toBe('Simulate')
      expect(wrapper.find('.token-simulation-controls').exists()).toBe(false)

      await simulate.trigger('click')

      expect(bpmnJs.lastViewer().toggleMode.toggleMode).toHaveBeenLastCalledWith(true)
      expect(simulate.text()).toBe('Stop')
      expect(wrapper.find('.diagram-modeler-bottom-left .token-simulation-controls').exists()).toBe(true)

      await simulate.trigger('click')
      expect(bpmnJs.lastViewer().toggleMode.toggleMode).toHaveBeenLastCalledWith(false)
      expect(wrapper.find('.token-simulation-controls').exists()).toBe(false)
    })

    it('runs the new viewer\'s simulation once the theme rebuilds the tile', async () => {
      mockFetchSuccess()
      const wrapper = await mountAndRender({ theme: 'light' })
      const lightViewer = bpmnJs.lastViewer()

      await wrapper.setProps({ theme: 'dark' })
      giveSize(wrapper.find('.live-diagram-canvas').element, 800, 500)
      await settle()
      expect(bpmnJs.lastViewer()).not.toBe(lightViewer)
      await wrapper.find('.token-simulation-switch').trigger('click')

      expect(bpmnJs.lastViewer().toggleMode.toggleMode).toHaveBeenLastCalledWith(true)
      expect(lightViewer.toggleMode.toggleMode).not.toHaveBeenCalled()
      expect(wrapper.find('.token-simulation-switch').text()).toBe('Stop')
    })

    it('caps the fit at maxScale', async () => {
      bpmnJs.viewbox = SMALL_DIAGRAM
      mockFetchSuccess()

      await mountAndRender({ maxScale: 1 })

      expect(bpmnJs.lastViewer().fittedViewbox()).toMatchObject({ width: 800, height: 500 })
    })

    it('shows an error and no Open when the file cannot be fetched', async () => {
      mockFetchFiles({})

      const wrapper = await mountAndRender({ bpmnFilePath: 'missing.bpmn' })

      expect(wrapper.text()).toContain('Failed to load BPMN: Failed to fetch BPMN file: 404')
      expect(button(OPEN)).toBeNull()
      expect(bpmnJs.viewers).toHaveLength(0)
    })

    it('waits for a hidden slide and renders once it is entered with a size', async () => {
      vi.useFakeTimers()
      mockFetchSuccess()
      const wrapper = mount(BpmnTokenSimulation, { attachTo: document.body, props: { bpmnFilePath: 'test.bpmn' } })

      await vi.advanceTimersByTimeAsync(6000)
      expect(bpmnJs.viewers).toHaveLength(0)
      expect(wrapper.text()).not.toContain('Failed to load BPMN')

      giveSize(wrapper.find('.live-diagram-canvas').element, 800, 500)
      const slideEntered = slideEnterCallbacks[0]()
      await vi.advanceTimersByTimeAsync(100)
      await slideEntered

      expect(bpmnJs.viewers).toHaveLength(1)
      expect(button(OPEN)).not.toBeNull()
    })

    it('does not render again when the slide is entered after the first render', async () => {
      mockFetchSuccess()
      await mountAndRender()

      await slideEnterCallbacks[0]()
      await settle()

      expect(bpmnJs.viewers).toHaveLength(1)
    })

    it('destroys the viewer on unmount', async () => {
      mockFetchSuccess()
      const wrapper = await mountAndRender()

      wrapper.unmount()

      expect(bpmnJs.lastViewer().destroy).toHaveBeenCalledOnce()
    })

    it('unmounts cleanly before the render finished', () => {
      mockFetchSuccess()
      const wrapper = mountSimulation()

      expect(() => wrapper.unmount()).not.toThrow()
    })
  })

  describe('workspace', () => {
    it('offers no Open with fullscreen=false', async () => {
      mockFetchSuccess()

      await mountAndRender({ fullscreen: false })

      expect(bpmnJs.viewers).toHaveLength(1)
      expect(button(OPEN)).toBeNull()
    })

    it('opens a modeler with the token simulation switched on when Open is clicked', async () => {
      mockFetchSuccess()
      await mountAndRender()

      await openWorkspace()

      const modeler = bpmnJs.lastModeler()
      expect(workspace()).not.toBeNull()
      expect(modeler.options.container).toBe(document.body.querySelector('.diagram-workspace .workspace-canvas'))
      expect(modeler.options.additionalModules).toContain('token-simulation-modeler')
      expect(modeler.importXML).toHaveBeenCalledWith(BPMN_XML)
      expect(modeler.toggleMode.toggleMode).toHaveBeenLastCalledWith(true)
      // The simulation is no mode: with Model alone there is no switch, Stop sits bottom-left.
      expect(document.body.querySelector('.workspace-modes')).toBeNull()
      expect(workspace()!.querySelector('.workspace-bottom-left .token-simulation-switch')?.textContent?.trim()).toBe('Stop')
    })

    it('draws the tile and the workspace dark with theme="dark"', async () => {
      mockFetchSuccess()
      await mountAndRender({ theme: 'dark' })

      await openWorkspace()

      expect(bpmnJs.lastViewer().options.bpmnRenderer).toMatchObject({ defaultStrokeColor: '#e6e6e6' })
      expect(bpmnJs.lastModeler().options.bpmnRenderer).toMatchObject({ defaultStrokeColor: '#e6e6e6' })
      expect(workspace()!.classList).toContain('diagram-theme-dark')
    })

    it('keeps the tile when nothing was edited', async () => {
      mockFetchSuccess()
      await mountAndRender()
      await openWorkspace()

      button(DONE)!.click()
      await settle()

      expect(bpmnJs.viewers).toHaveLength(1)
      expect(bpmnJs.viewers[0].destroy).not.toHaveBeenCalled()
    })

    it('renders an edit made in Model on the tile after Done', async () => {
      mockFetchSuccess()
      await mountAndRender()
      await openWorkspace()
      bpmnJs.savedXml = '<definitions id="edited"></definitions>'
      bpmnJs.lastModeler().fire('commandStack.changed')

      button(DONE)!.click()
      await settle()

      expect(bpmnJs.lastViewer().importXML).toHaveBeenLastCalledWith('<definitions id="edited"></definitions>')
    })

    it('redraws the inline viewer dark when the deck turns dark', async () => {
      mockFetchSuccess()
      const wrapper = await mountAndRender()

      document.documentElement.classList.add('dark')
      await nextTick()
      await settle()

      const [lightViewer, darkViewer] = bpmnJs.viewers
      expect(lightViewer.options.bpmnRenderer).toEqual({})
      expect(darkViewer.options.bpmnRenderer).toMatchObject({ defaultStrokeColor: '#e6e6e6' })
      expect(wrapper.find('.bpmn-token-simulation').classes()).toContain('diagram-theme-dark')
    })

    it('puts the simulation chrome and Open on the dark theme with theme="dark"', async () => {
      mockFetchSuccess()
      const wrapper = await mountAndRender({ theme: 'dark' })

      expect(wrapper.find('.bpmn-token-simulation').classes()).toContain('diagram-theme-dark')
    })

    it('destroys only the workspace modeler on Done', async () => {
      mockFetchSuccess()
      await mountAndRender()
      await openWorkspace()

      button(DONE)!.click()
      await settle()

      expect(workspace()).toBeNull()
      expect(bpmnJs.lastModeler().destroy).toHaveBeenCalledOnce()
      expect(bpmnJs.lastViewer().destroy).not.toHaveBeenCalled()
    })

    it('destroys the viewer and the modeler on unmount while the workspace is open', async () => {
      mockFetchSuccess()
      const wrapper = await mountAndRender()
      await openWorkspace()

      wrapper.unmount()

      expect(bpmnJs.lastViewer().destroy).toHaveBeenCalledOnce()
      expect(bpmnJs.lastModeler().destroy).toHaveBeenCalledOnce()
      expect(workspace()).toBeNull()
    })
  })

  describe('data simulation', () => {
    beforeEach(() => {
      bpmnJs.services = {
        pathSimulation: {
          simulate: vi.fn(),
          clear: vi.fn(),
          deriveVariables: vi.fn(() => [{ name: 'orderTotal', type: 'number', range: { min: 0, max: 10000, step: 100 } }]),
          variablesOf: vi.fn((scenario?: { variables: object }) => ({ ...scenario?.variables })),
        },
        dataSimulation: { setEnabled: vi.fn(), selectScenario: vi.fn(), setStartVariables: vi.fn() },
        dataStartForm: { open: vi.fn() },
      }
    })

    function startRun(): ReturnType<typeof vi.fn> {
      const start = vi.fn()
      ;(bpmnJs.services.dataStartForm as { open: (event: unknown, start: () => void) => void }).open({}, start)
      return start
    }

    function dataSimulation() {
      return bpmnJs.services.dataSimulation as Record<'setEnabled' | 'selectScenario' | 'setStartVariables', ReturnType<typeof vi.fn>>
    }

    it('shows the data pill in the tile, and ▶ starts at once with its scenario and values', async () => {
      mockFetchFiles({ 'test.bpmn': BPMN_XML, 'test.scenarios.json': JSON.stringify(SCENARIOS) })
      const wrapper = await mountAndRender({ engine: 'zeebe', scenariosFilePath: 'test.scenarios.json' })

      const scenario = wrapper.find('.data-pill--tile select[aria-label="Scenario"]')
      expect((scenario.element as HTMLSelectElement).value).toBe('small-order')
      expect(dataSimulation().setEnabled).toHaveBeenLastCalledWith(true)

      await scenario.setValue('large-order')
      expect(startRun()).toHaveBeenCalled()
      expect(dataSimulation().selectScenario).toHaveBeenLastCalledWith('large-order')
      expect(dataSimulation().setStartVariables).toHaveBeenLastCalledWith({ orderTotal: 6890 })
    })

    it('runs the plain click-through on "No data"', async () => {
      mockFetchFiles({ 'test.bpmn': BPMN_XML, 'test.scenarios.json': JSON.stringify(SCENARIOS) })
      const wrapper = await mountAndRender({ engine: 'zeebe', scenariosFilePath: 'test.scenarios.json' })

      await wrapper.find('.data-pill--tile select[aria-label="Scenario"]').setValue('')

      expect(dataSimulation().setEnabled).toHaveBeenLastCalledWith(false)
    })

    it('keeps the values set on the tile in Simulate in the workspace', async () => {
      mockFetchFiles({ 'test.bpmn': BPMN_XML, 'test.scenarios.json': JSON.stringify(SCENARIOS) })
      const wrapper = await mountAndRender({ engine: 'zeebe', scenariosFilePath: 'test.scenarios.json' })
      await wrapper.find('.data-pill--tile input[name="orderTotal"]').setValue('4000')

      await openWorkspace()

      const input = document.body.querySelector<HTMLInputElement>('.diagram-workspace .data-pill--workspace input[name="orderTotal"]')
      expect(input?.value).toBe('4000')
      startRun()
      expect(dataSimulation().selectScenario).toHaveBeenLastCalledWith(null)
      expect(dataSimulation().setStartVariables).toHaveBeenLastCalledWith({ orderTotal: 4000 })
    })

    it.each([
      ['zeebe', { zeebe: { name: 'zeebe' } }],
      ['camunda7', { camunda: { name: 'camunda' } }],
    ])('runs with the %s moddle and the fetched scenarios', async (engine, moddleExtensions) => {
      mockFetchFiles({ 'test.bpmn': BPMN_XML, 'test.scenarios.json': JSON.stringify(SCENARIOS) })

      await mountAndRender({ engine, scenariosFilePath: 'test.scenarios.json' })

      expect(bpmnJs.lastViewer().options).toMatchObject({
        additionalModules: expect.arrayContaining(['data-simulation']),
        moddleExtensions,
        dataSimulation: { engine, scenarios: SCENARIOS },
      })
    })

    it('runs the plain token simulation for an engine without scenarios', async () => {
      mockFetchSuccess()

      await mountAndRender({ engine: 'zeebe' })

      expect(bpmnJs.lastViewer().options.additionalModules).not.toContain('data-simulation')
      expect(bpmnJs.lastViewer().options).not.toHaveProperty('dataSimulation')
    })

    it('runs the plain token simulation for scenarios without an engine', async () => {
      const fetchMock = mockFetchSuccess()

      await mountAndRender({ scenariosFilePath: 'test.scenarios.json' })

      expect(bpmnJs.lastViewer().options).not.toHaveProperty('dataSimulation')
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('fetches the scenarios once for the tile and the workspace', async () => {
      const fetchMock = mockFetchFiles({ 'test.bpmn': BPMN_XML, 'test.scenarios.json': JSON.stringify(SCENARIOS) })
      await mountAndRender({ engine: 'zeebe', scenariosFilePath: 'test.scenarios.json' })

      await openWorkspace()

      const scenarioFetches = fetchMock.mock.calls.filter(([url]) => url.endsWith('/test.scenarios.json'))
      expect(scenarioFetches).toHaveLength(1)
      expect(bpmnJs.lastViewer().options.dataSimulation.scenarios).toEqual(SCENARIOS)
      expect(bpmnJs.lastModeler().options).toMatchObject({
        additionalModules: expect.arrayContaining(['token-simulation-modeler', 'data-simulation']),
        moddleExtensions: { zeebe: { name: 'zeebe' } },
        dataSimulation: { engine: 'zeebe', scenarios: SCENARIOS },
      })
    })

    it('shows an error when the scenarios cannot be fetched', async () => {
      mockFetchSuccess()

      const wrapper = await mountAndRender({ engine: 'zeebe', scenariosFilePath: 'missing.scenarios.json' })

      expect(wrapper.text()).toContain('Failed to load BPMN: Failed to fetch BPMN file: 404')
      expect(bpmnJs.viewers).toHaveLength(0)
    })

    it('fetches the scenarios again on slide enter after a failed fetch', async () => {
      mockFetchSuccess()
      const wrapper = await mountAndRender({ engine: 'zeebe', scenariosFilePath: 'test.scenarios.json' })
      expect(wrapper.text()).toContain('Failed to load BPMN')

      const retriedFetch = mockFetchFiles({ 'test.bpmn': BPMN_XML, 'test.scenarios.json': JSON.stringify(SCENARIOS) })
      await slideEnterCallbacks[0]()
      await settle()

      expect(retriedFetch).toHaveBeenCalledWith(`${window.location.origin}/test.scenarios.json`)
      expect(wrapper.text()).not.toContain('Failed to load BPMN')
      expect(bpmnJs.lastViewer().options.dataSimulation.scenarios).toEqual(SCENARIOS)
    })
  })

  it('drops its card with frame="none"', async () => {
    const wrapper = await mountAndRender({ frame: 'none' })

    expect(wrapper.classes()).toContain('diagram-tile--frameless')
    expect(wrapper.classes()).not.toContain('diagram-tile--card')
  })
})
