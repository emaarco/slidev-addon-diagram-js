import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'

vi.mock('bpmn-js/lib/Viewer', async () => ({ default: (await import('../../src/bpmn/fakeBpmnJs')).FakeBpmnViewer }))
vi.mock('bpmn-js/lib/Modeler', async () => ({ default: (await import('../../src/bpmn/fakeBpmnJs')).FakeBpmnModeler }))
vi.mock('bpmn-js-token-simulation', () => ({ default: 'token-simulation-modeler' }))
vi.mock('bpmn-js-token-simulation/lib/viewer', () => ({ default: 'token-simulation-viewer' }))
vi.mock('@emaarco/bpmn-js-data-simulation', async importOriginal => ({
  ...await importOriginal<object>(),
  PathSimulationModule: 'path-simulation',
}))
vi.mock('../../../src/bpmn/engines/zeebe', () => ({
  zeebeEngine: { additionalModules: ['zeebe-module'], moddleExtensions: { zeebe: {} }, supportsTransactionBoundaries: false },
}))
vi.mock('../../../src/bpmn/engines/camunda7', () => ({
  camunda7Engine: { additionalModules: ['camunda7-module'], moddleExtensions: { camunda: {} }, supportsTransactionBoundaries: true },
}))

const { slideEnterCallbacks } = vi.hoisted(() => ({ slideEnterCallbacks: [] as Array<() => Promise<void>> }))

vi.mock('@slidev/client', () => ({
  onSlideEnter: (callback: () => Promise<void>) => slideEnterCallbacks.push(callback),
}))

import BpmnModeler from '../../../components/bpmn/BpmnModeler.vue'
import { bpmnJs, SMALL_DIAGRAM } from '../../src/bpmn/fakeBpmnJs'

enableAutoUnmount(afterEach)

const BPMN_XML = '<definitions id="newsletter"></definitions>'
const EDITED_XML = '<definitions id="newsletter">edited</definitions>'

function mockFetch(response: { ok: boolean; status?: number; text?: () => Promise<string> }) {
  const fetchMock = vi.fn().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function mockFetchSuccess() {
  return mockFetch({ ok: true, text: () => Promise.resolve(BPMN_XML) })
}

function mountModeler(props: Record<string, unknown> = { bpmnFilePath: 'test.bpmn' }) {
  const wrapper = mount(BpmnModeler, { attachTo: document.body, props })
  const canvas = wrapper.find('.live-diagram-canvas').element
  Object.defineProperty(canvas, 'clientWidth', { value: 800, configurable: true })
  Object.defineProperty(canvas, 'clientHeight', { value: 500, configurable: true })
  return wrapper
}

async function settle() {
  for (let i = 0; i < 3; i++) {
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))
  }
}

const OPEN = 'Open'
const DONE = 'Back to the slide (Esc)'

function button(title: string): HTMLButtonElement | null {
  return document.body.querySelector(`button[title="${title}"]`)
}

async function click(title: string) {
  button(title)!.click()
  await settle()
}

async function switchMode(label: string) {
  const mode = [...document.body.querySelectorAll<HTMLButtonElement>('.workspace-modes button')].find(button => button.textContent === label)
  mode!.click()
  await settle()
}

async function mountAndRender(props?: Record<string, unknown>) {
  const wrapper = mountModeler(props)
  await settle()
  return wrapper
}

function workspace(): Element | null {
  return document.body.querySelector('.diagram-workspace')
}

// An edit in the open modeler: it serialises to the edited XML from now on.
function edit(modeler = bpmnJs.lastModeler()): void {
  bpmnJs.savedXml = EDITED_XML
  modeler.fire('commandStack.changed')
}

describe('BpmnModeler.vue', () => {
  beforeEach(() => {
    bpmnJs.reset()
    // What a modeler serialises right after the import; edit() changes it.
    bpmnJs.savedXml = BPMN_XML
    slideEnterCallbacks.length = 0
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  describe('preview', () => {
    it('shows the loading state and no Open button until the diagram is rendered', () => {
      mockFetchSuccess()

      const wrapper = mountModeler()

      expect(wrapper.text()).toContain('Loading BPMN diagram...')
      expect(button(OPEN)).toBeNull()
    })

    it('defaults to full width and 500px height', () => {
      mockFetchSuccess()

      const root = mountModeler().element as HTMLDivElement

      expect(root.style.width).toBe('100%')
      expect(root.style.height).toBe('500px')
    })

    it('applies the width and height props', () => {
      mockFetchSuccess()

      const root = mountModeler({ bpmnFilePath: 'test.bpmn', width: '80%', height: '700px' }).element as HTMLDivElement

      expect(root.style.width).toBe('80%')
      expect(root.style.height).toBe('700px')
    })

    it('renders the fetched file in a fitted viewer and offers Open', async () => {
      const fetchMock = mockFetchSuccess()

      const wrapper = await mountAndRender()

      expect(fetchMock).toHaveBeenCalledWith(`${window.location.origin}/test.bpmn`)
      expect(bpmnJs.viewers).toHaveLength(1)
      expect(bpmnJs.lastViewer().options.container).toBe(wrapper.find('.live-diagram-canvas').element)
      expect(bpmnJs.lastViewer().importXML).toHaveBeenCalledWith(BPMN_XML)
      expect(bpmnJs.lastViewer().fittedViewbox()).toBeDefined()
      expect(wrapper.text()).not.toContain('Loading BPMN diagram...')
      expect(button(OPEN)?.textContent).toContain('Open')
    })

    it('renders a blank diagram without fetching when no file path is given', async () => {
      const fetchMock = mockFetchSuccess()

      await mountAndRender({})

      expect(fetchMock).not.toHaveBeenCalled()
      expect(bpmnJs.lastViewer().importXML).toHaveBeenCalledWith(expect.stringContaining('<bpmn:startEvent id="StartEvent_1" />'))
      expect(button(OPEN)).not.toBeNull()
    })

    it('shows an error and no Open button when the file cannot be fetched', async () => {
      mockFetch({ ok: false, status: 404 })

      const wrapper = await mountAndRender({ bpmnFilePath: 'missing.bpmn' })

      expect(wrapper.text()).toContain('Failed to load BPMN: Failed to fetch BPMN file: 404')
      expect(button(OPEN)).toBeNull()
    })

    it('does not render again when the slide is entered after the first render', async () => {
      mockFetchSuccess()
      await mountAndRender()

      await slideEnterCallbacks[0]()
      await settle()

      expect(bpmnJs.viewers).toHaveLength(1)
    })

    it('loads the token simulation into the preview with tokenSimulation', async () => {
      mockFetchSuccess()

      await mountAndRender({ bpmnFilePath: 'test.bpmn', tokenSimulation: true })

      expect(bpmnJs.lastViewer().options.additionalModules).toContain('token-simulation-viewer')
    })

    it('renders a plain preview without tokenSimulation', async () => {
      mockFetchSuccess()

      await mountAndRender()

      expect(bpmnJs.lastViewer().options).not.toHaveProperty('additionalModules')
    })

    it('caps the preview fit at maxScale', async () => {
      bpmnJs.viewbox = SMALL_DIAGRAM
      mockFetchSuccess()

      await mountAndRender({ bpmnFilePath: 'test.bpmn', maxScale: 1 })

      expect(bpmnJs.lastViewer().fittedViewbox()).toMatchObject({ width: 800, height: 500 })
    })

    it('ignores an invalid maxScale', async () => {
      bpmnJs.viewbox = SMALL_DIAGRAM
      mockFetchSuccess()

      await mountAndRender({ bpmnFilePath: 'test.bpmn', maxScale: 0 })

      expect(bpmnJs.lastViewer().fittedViewbox()).toMatchObject({ width: 400, height: 250 })
    })

    it('destroys the preview viewer on unmount', async () => {
      mockFetchSuccess()
      const wrapper = await mountAndRender()

      wrapper.unmount()

      expect(bpmnJs.lastViewer().destroy).toHaveBeenCalledOnce()
    })
  })

  describe('with the path simulation', () => {
    const pathSimulation = {
      simulate: vi.fn(() => ({ taken: [], skipped: [], decisions: {}, measures: {} })),
      clear: vi.fn(),
      deriveVariables: vi.fn(() => [{ name: 'orderTotal', type: 'number', range: { min: 0, max: 10000, step: 100 } }]),
      variablesOf: vi.fn(() => ({})),
    }

    async function mountWithPath() {
      bpmnJs.services = { pathSimulation, elementRegistry: { get: () => undefined } }
      mockFetchSuccess()
      return mountAndRender({ bpmnFilePath: 'test.bpmn', engine: 'zeebe', pathSimulation: true, variables: { orderTotal: 1290 } })
    }

    beforeEach(() => {
      Object.values(pathSimulation).forEach(fn => fn.mockClear())
      pathSimulation.deriveVariables.mockReturnValue([{ name: 'orderTotal', type: 'number', range: { min: 0, max: 10000, step: 100 } }])
    })

    it('marks the path on the preview with the data pill inside the tile', async () => {
      const wrapper = await mountWithPath()

      expect(bpmnJs.lastViewer().options.additionalModules).toEqual(['path-simulation'])
      expect(pathSimulation.simulate).toHaveBeenLastCalledWith({ orderTotal: 1290 })
      expect(wrapper.find('.diagram-modeler-preview .data-pill--tile input[name="orderTotal"]').exists()).toBe(true)
    })

    it('opens in Model without the data pill and with the modeler unmarked', async () => {
      await mountWithPath()
      const simulations = pathSimulation.simulate.mock.calls.length

      await click(OPEN)

      expect(document.body.querySelector('.diagram-workspace .data-pill-anchor')).toBeNull()
      expect(pathSimulation.simulate).toHaveBeenCalledTimes(simulations)
    })

    it('shows the data pill with the values in Path, follows every edit and unmarks the modeler back in Model', async () => {
      await mountWithPath()
      await click(OPEN)

      await switchMode('Path')
      expect(document.body.querySelector<HTMLInputElement>('.diagram-workspace .data-pill--workspace input[name="orderTotal"]')?.value).toBe('1290')
      expect(bpmnJs.lastModeler().options.additionalModules).toContain('path-simulation')
      const simulations = pathSimulation.simulate.mock.calls.length

      bpmnJs.lastModeler().fire('commandStack.changed')
      await settle()

      // On the modeler, and on the tile underneath.
      expect(pathSimulation.simulate).toHaveBeenCalledTimes(simulations + 2)
      expect(pathSimulation.simulate).toHaveBeenLastCalledWith({ orderTotal: 1290 })

      pathSimulation.clear.mockClear()
      await switchMode('Model')
      expect(pathSimulation.clear).toHaveBeenCalledOnce()
      expect(document.body.querySelector('.diagram-workspace .data-pill-anchor')).toBeNull()
    })

    it('gives a variable an edit adds a control, even next to a listed controls', async () => {
      bpmnJs.services = { pathSimulation, elementRegistry: { get: () => undefined } }
      mockFetchSuccess()
      await mountAndRender({ bpmnFilePath: 'test.bpmn', pathSimulation: true, controls: ['creditworthy'], variables: { orderTotal: 1290 } })
      await click(OPEN)
      await switchMode('Path')
      const names = () => [...document.body.querySelectorAll('.diagram-workspace .data-pill-var')].map(row => row.getAttribute('data-name'))
      expect(names()).toEqual([])

      pathSimulation.deriveVariables.mockReturnValue([
        { name: 'orderTotal', type: 'number', range: { min: 0, max: 10000, step: 100 } },
        { name: 'testSize', type: 'number', range: { min: 0, max: 10, step: 0.1 } },
      ])
      bpmnJs.lastModeler().fire('commandStack.changed')
      await settle()

      expect(names()).toEqual(['testSize'])
    })

    it('shows no data pill without pathSimulation', async () => {
      mockFetchSuccess()
      const wrapper = await mountAndRender()

      expect(wrapper.find('.data-pill-anchor').exists()).toBe(false)
    })
  })

  describe('with the token simulation and data', () => {
    const SCENARIOS = { scenarios: [{ id: 'small-order', name: 'Small order', variables: { orderTotal: 1290 } }] }

    beforeEach(() => {
      bpmnJs.services = {
        pathSimulation: {
          simulate: vi.fn(() => ({ taken: [], skipped: [], decisions: {}, measures: {} })),
          clear: vi.fn(),
          deriveVariables: vi.fn(() => [{ name: 'orderTotal', type: 'number', range: { min: 0, max: 10000, step: 100 } }]),
          variablesOf: vi.fn((scenario?: { variables: object }) => ({ ...scenario?.variables })),
        },
        dataSimulation: { setEnabled: vi.fn(), selectScenario: vi.fn(), setStartVariables: vi.fn() },
        dataStartForm: { open: vi.fn() },
        elementRegistry: { get: () => undefined },
      }
      vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => Promise.resolve({
        ok: true,
        text: () => Promise.resolve(url.endsWith('.json') ? JSON.stringify(SCENARIOS) : BPMN_XML),
      })))
    })

    it('runs the preview with the scenarios\' data, Simulate and the data pill on the tile and in the workspace, ▶ starting with it', async () => {
      const wrapper = await mountAndRender({ bpmnFilePath: 'test.bpmn', tokenSimulation: true, engine: 'zeebe', scenariosFilePath: 'test.scenarios.json' })

      expect(bpmnJs.lastViewer().options.dataSimulation).toEqual({ engine: 'zeebe', scenarios: SCENARIOS })
      expect(wrapper.find('.diagram-modeler-bottom-left .token-simulation-switch').exists()).toBe(true)
      expect(wrapper.find('.data-pill--tile input[name="orderTotal"]').exists()).toBe(true)

      await click(OPEN)
      expect(document.body.querySelector('.diagram-workspace .workspace-bottom-left .token-simulation-switch')?.textContent?.trim()).toBe('Simulate')
      expect(document.body.querySelector('.diagram-workspace .data-pill--workspace input[name="orderTotal"]')).not.toBeNull()
      const start = vi.fn()
      ;(bpmnJs.services.dataStartForm as { open: (event: unknown, start: () => void) => void }).open({}, start)
      expect(bpmnJs.services.dataSimulation).toMatchObject({ setStartVariables: expect.any(Function) })
      expect((bpmnJs.services.dataSimulation as { setStartVariables: ReturnType<typeof vi.fn> }).setStartVariables).toHaveBeenLastCalledWith({ orderTotal: 1290 })
      expect(start).toHaveBeenCalled()
    })

    it('shows Simulate in the workspace only, not on a tile the path simulation takes', async () => {
      const wrapper = await mountAndRender({ bpmnFilePath: 'test.bpmn', tokenSimulation: true, pathSimulation: true, variables: { orderTotal: 1 } })

      expect(wrapper.find('.token-simulation-switch').exists()).toBe(false)
      await click(OPEN)
      expect(document.body.querySelector('.diagram-workspace .token-simulation-switch')).not.toBeNull()
    })

    it('decides the gateways in Simulate from the path\'s data, FEEL without an engine', async () => {
      await mountAndRender({ bpmnFilePath: 'test.bpmn', tokenSimulation: true, pathSimulation: true, variables: { orderTotal: 1290 } })
      await click(OPEN)

      expect(bpmnJs.lastModeler().options).toMatchObject({ dataSimulation: { engine: 'zeebe' } })
      expect(bpmnJs.lastModeler().options.additionalModules).toContain('path-simulation')
    })
  })

  describe('workspace', () => {
    it('opens a modeler on the rendered diagram when Open is clicked', async () => {
      mockFetchSuccess()
      await mountAndRender()

      await click(OPEN)

      expect(workspace()).not.toBeNull()
      expect(bpmnJs.modelers).toHaveLength(1)
      expect(bpmnJs.lastModeler().options.container).toBe(document.body.querySelector('.diagram-workspace .workspace-canvas'))
      expect(bpmnJs.lastModeler().importXML).toHaveBeenCalledWith(BPMN_XML)
    })

    it('re-renders the preview with the edited diagram on Done', async () => {
      mockFetchSuccess()
      await mountAndRender()
      await click(OPEN)
      const modeler = bpmnJs.lastModeler()

      edit(modeler)
      await click(DONE)

      expect(modeler.saveXML).toHaveBeenCalled()
      expect(modeler.destroy).toHaveBeenCalledOnce()
      expect(workspace()).toBeNull()
      expect(bpmnJs.viewers).toHaveLength(2)
      expect(bpmnJs.viewers[0].destroy).toHaveBeenCalledOnce()
      expect(bpmnJs.lastViewer().importXML).toHaveBeenCalledWith(EDITED_XML)
    })

    it('opens the edited diagram the next time Open is clicked', async () => {
      mockFetchSuccess()
      await mountAndRender()
      await click(OPEN)
      edit()
      await click(DONE)

      await click(OPEN)

      expect(bpmnJs.lastModeler().importXML).toHaveBeenCalledWith(EDITED_XML)
    })

    it('keeps the preview when the workspace closes without edits', async () => {
      mockFetchSuccess()
      await mountAndRender()
      await click(OPEN)
      const modeler = bpmnJs.lastModeler()

      await click(DONE)

      expect(modeler.destroy).toHaveBeenCalledOnce()
      expect(workspace()).toBeNull()
      expect(bpmnJs.viewers).toHaveLength(1)
      expect(bpmnJs.lastViewer().destroy).not.toHaveBeenCalled()
    })

    it('destroys the open modeler and the preview on unmount', async () => {
      mockFetchSuccess()
      const wrapper = await mountAndRender()
      await click(OPEN)

      wrapper.unmount()

      expect(bpmnJs.lastModeler().destroy).toHaveBeenCalledOnce()
      expect(bpmnJs.lastViewer().destroy).toHaveBeenCalledOnce()
      expect(workspace()).toBeNull()
    })

    it('has no properties panel without an engine', async () => {
      mockFetchSuccess()
      await mountAndRender()

      await click(OPEN)

      expect(document.body.querySelector('.diagram-modeler-properties-panel')).toBeNull()
      expect(button('Properties')).toBeNull()
      expect(bpmnJs.lastModeler().options).not.toHaveProperty('propertiesPanel')
    })

    it.each(['zeebe', 'camunda7'])('mounts the properties panel beside the canvas for engine="%s"', async (engine) => {
      mockFetchSuccess()
      await mountAndRender({ bpmnFilePath: 'test.bpmn', engine })

      await click(OPEN)

      const panel = document.body.querySelector('.diagram-workspace .diagram-modeler-properties-panel')
      expect(panel).not.toBeNull()
      expect(bpmnJs.lastModeler().options.propertiesPanel).toEqual({ parent: panel })
      expect(bpmnJs.lastModeler().options.additionalModules).toEqual([`${engine}-module`])
    })

    it('opens with the properties panel collapsed and resizes the canvas when it is shown', async () => {
      mockFetchSuccess()
      await mountAndRender({ bpmnFilePath: 'test.bpmn', engine: 'zeebe' })
      await click(OPEN)
      const { canvas } = bpmnJs.lastModeler()
      const aside = document.body.querySelector<HTMLElement>('.diagram-modeler-properties-panel')!.parentElement!
      expect(aside.style.display).toBe('none')
      canvas.resized.mockClear()

      await click('Properties')

      expect(aside.style.display).toBe('')
      expect(button('Properties')!.getAttribute('aria-pressed')).toBe('true')
      expect(canvas.resized).toHaveBeenCalledOnce()
    })

    it('loads the token simulation into the modeler with tokenSimulation', async () => {
      mockFetchSuccess()
      await mountAndRender({ bpmnFilePath: 'test.bpmn', tokenSimulation: true })

      await click(OPEN)

      expect(bpmnJs.lastModeler().options.additionalModules).toEqual(['token-simulation-modeler', expect.objectContaining({ coloredScopes: expect.any(Array) })])
      expect(bpmnJs.lastModeler().toggleMode.toggleMode).not.toHaveBeenCalled()
      // Simulate is a button of the bottom-left row, no mode: with Model alone there is no switch.
      expect(document.body.querySelector('.workspace-modes')).toBeNull()
      const simulate = document.body.querySelector<HTMLButtonElement>('.diagram-workspace .token-simulation-switch')!
      simulate.click()
      await settle()
      expect(bpmnJs.lastModeler().toggleMode.toggleMode).toHaveBeenLastCalledWith(true)
      expect(simulate.textContent?.trim()).toBe('Stop')
    })


    it('shows transaction boundaries with transactionBoundaries and engine="camunda7"', async () => {
      mockFetchSuccess()
      await mountAndRender({ bpmnFilePath: 'test.bpmn', engine: 'camunda7', transactionBoundaries: true })

      await click(OPEN)

      expect(bpmnJs.lastModeler().transactionBoundaries.show).toHaveBeenCalledOnce()
    })

    it('does not show transaction boundaries by default', async () => {
      mockFetchSuccess()
      await mountAndRender({ bpmnFilePath: 'test.bpmn', engine: 'camunda7' })

      await click(OPEN)

      expect(bpmnJs.lastModeler().transactionBoundaries.show).not.toHaveBeenCalled()
    })

    it('warns instead of showing transaction boundaries without engine="camunda7"', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      mockFetchSuccess()
      await mountAndRender({ bpmnFilePath: 'test.bpmn', engine: 'zeebe', transactionBoundaries: true })

      await click(OPEN)

      expect(bpmnJs.lastModeler().transactionBoundaries.show).not.toHaveBeenCalled()
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('transactionBoundaries requires engine="camunda7"'))
    })

    it('caps the modeler fit at maxScale', async () => {
      bpmnJs.viewbox = SMALL_DIAGRAM
      mockFetchSuccess()
      await mountAndRender({ bpmnFilePath: 'test.bpmn', maxScale: 1 })

      await click(OPEN)

      expect(bpmnJs.lastModeler().fittedViewbox()).toMatchObject({ width: 800, height: 500 })
    })
  })

  it('drops its card with frame="none"', async () => {
    const wrapper = await mountAndRender({ bpmnFilePath: 'test.bpmn', frame: 'none' })

    expect(wrapper.classes()).toContain('diagram-tile--frameless')
    expect(wrapper.classes()).not.toContain('diagram-tile--card')
  })
})
