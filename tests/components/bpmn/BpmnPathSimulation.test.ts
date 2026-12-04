import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { ref } from 'vue'

vi.mock('bpmn-js/lib/Viewer', async () => ({ default: (await import('../../src/bpmn/fakeBpmnJs')).FakeBpmnViewer }))
vi.mock('bpmn-js/lib/Modeler', async () => ({ default: (await import('../../src/bpmn/fakeBpmnJs')).FakeBpmnModeler }))
vi.mock('@emaarco/bpmn-js-data-simulation', async importOriginal => ({
  ...await importOriginal<object>(),
  PathSimulationModule: 'path-simulation',
}))
vi.mock('../../../src/bpmn/engines/zeebe', () => ({
  zeebeEngine: { additionalModules: [], moddleExtensions: { zeebe: { name: 'zeebe' } }, supportsTransactionBoundaries: false },
}))
vi.mock('../../../src/bpmn/engines/camunda7', () => ({
  camunda7Engine: { additionalModules: [], moddleExtensions: { camunda: { name: 'camunda' } }, supportsTransactionBoundaries: true },
}))

const { slide } = vi.hoisted(() => ({
  slide: {
    clicks: null as unknown as { value: number },
    register: vi.fn() as Mock<(key: string, info: { delta: number; max: number }) => void>,
    unregister: vi.fn() as Mock<(key: string) => void>,
  },
}))

vi.mock('@slidev/client', () => ({
  onSlideEnter: () => {},
  useSlideContext: () => ({ $clicks: slide.clicks, $clicksContext: { register: slide.register, unregister: slide.unregister } }),
}))

import type { DeriveVariablesOptions, PathVariable, Scenario, SimulatedPath, Variables } from '@emaarco/bpmn-js-data-simulation'
import BpmnPathSimulation from '../../../components/bpmn/BpmnPathSimulation.vue'
import { bpmnJs } from '../../src/bpmn/fakeBpmnJs'
import { BIKE_ORDER_NAMES, fakeElementRegistry } from '../../src/bpmn/fakeElementRegistry'

enableAutoUnmount(afterEach)

const SCENARIOS = {
  scenarios: [
    { id: 'small-order', name: 'Small order', variables: { orderTotal: 1290, accessories: [] }, taskResults: { Task_CheckCredit: { score: 720 } } },
    { id: 'large-order', name: 'Large order', variables: { orderTotal: 6890, accessories: [] }, taskResults: { Task_CheckCredit: { score: 680 } } },
  ],
}

// Routes the credit gateway like the bike order's conditions: an unset order total makes it wait, any other value that is
// no number leaves it stuck.
function simulatePath(variables: Variables): SimulatedPath {
  const orderTotal = variables.orderTotal
  const decision = typeof orderTotal === 'number'
    ? { flows: [], takenFlowIds: [orderTotal > 5000 ? 'Flow_Review' : 'Flow_Approved'] }
    : orderTotal === undefined
      ? { flows: [], takenFlowIds: [], stuckReason: 'No variable found with name orderTotal', missingVariables: ['orderTotal'] }
      : { flows: [], takenFlowIds: [], stuckReason: 'orderTotal is not a number' }
  return { taken: [], skipped: [], decisions: { Gateway_Credit: decision }, measures: {} }
}

// How the bike order's conditions use a variable that has no value yet.
const TYPE_WITHOUT_VALUE: Record<string, 'boolean' | 'number'> = { creditworthy: 'boolean', orderTotal: 'number' }

// The variables the bike order's conditions read, typed by their value like the path simulation does.
function deriveVariables(values: Variables, options?: DeriveVariablesOptions): PathVariable[] {
  return ['creditworthy', 'orderTotal', 'accessories', 'customer'].map((name): PathVariable => {
    const value = values[name]
    const type = value === undefined ? TYPE_WITHOUT_VALUE[name] : typeof value
    if (type === 'boolean') return { name, type: 'boolean' }
    if (type === 'number') return { name, type: 'number', range: { min: 0, max: 20000, step: 200, ...options?.ranges?.[name] } }
    if (value === undefined || typeof value === 'string') return { name, type: 'text' }
    return { name, type: 'json' }
  })
}

// A scenario's variables and task results over the other scenarios, with creditworthy as the output mapping computes it.
function variablesOf(scenario: Scenario | undefined, fallbacks: readonly Scenario[]): Variables {
  const flatten = (candidate?: Scenario) => ({ ...candidate?.variables, ...Object.assign({}, ...Object.values(candidate?.taskResults ?? {})) })
  const variables: Variables = { ...Object.assign({}, ...fallbacks.map(flatten)), ...flatten(scenario) }
  return typeof variables.score === 'number' ? { ...variables, creditworthy: variables.score >= 600 } : variables
}

const pathSimulation = { simulate: vi.fn(simulatePath), deriveVariables: vi.fn(deriveVariables), variablesOf: vi.fn(variablesOf), clear: vi.fn() }
const overlays = { add: vi.fn(), remove: vi.fn() }

function mockFetchFiles(files: Record<string, string>) {
  vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => {
    const path = Object.keys(files).find(file => url.endsWith(`/${file}`))
    return Promise.resolve(path === undefined
      ? { ok: false, status: 404 }
      : { ok: true, text: () => Promise.resolve(files[path]) })
  }))
}

async function settle() {
  for (let i = 0; i < 3; i++) {
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))
  }
}

async function mountRendered(props: Record<string, unknown> = {}): Promise<VueWrapper> {
  const wrapper = mount(BpmnPathSimulation, { attachTo: document.body, props: { bpmnFilePath: 'test.bpmn', ...props } })
  const canvas = wrapper.find('.live-diagram-canvas').element
  Object.defineProperty(canvas, 'clientWidth', { value: 800, configurable: true })
  Object.defineProperty(canvas, 'clientHeight', { value: 400, configurable: true })
  await settle()
  return wrapper
}

function lastSimulatedVariables(): Variables {
  return pathSimulation.simulate.mock.lastCall![0]
}

// Opens the data pill's drawer, which holds every control.
async function openDrawer(wrapper: VueWrapper): Promise<void> {
  const more = wrapper.find('.data-pill-more')
  if (more.exists()) await more.trigger('click')
}

// The variables with a control: inline in the pill when they all fit, else in the drawer.
async function fieldNames(wrapper: VueWrapper): Promise<string[]> {
  await openDrawer(wrapper)
  const rows = wrapper.findAll('.data-pill-drawer .data-pill-row, .data-pill .data-pill-var')
  return rows.map(row => row.attributes('data-name')!)
}

// The reasons on the gateways the path stops at, as their markers' tooltips give them.
function gatewayNotices(): string[] {
  const lastRemoval = Math.max(0, ...overlays.remove.mock.invocationCallOrder)
  return overlays.add.mock.calls
    .filter((_, index) => overlays.add.mock.invocationCallOrder[index] > lastRemoval)
    .map(([, , overlay]) => (overlay.html as HTMLElement).getAttribute('aria-label')!)
}

describe('BpmnPathSimulation.vue', () => {
  beforeEach(() => {
    bpmnJs.reset()
    bpmnJs.services = { pathSimulation, overlays, elementRegistry: fakeElementRegistry(BIKE_ORDER_NAMES) }
    overlays.add.mockClear()
    overlays.remove.mockClear()
    slide.clicks = ref(0)
    slide.register = vi.fn()
    slide.unregister = vi.fn()
    mockFetchFiles({ 'test.bpmn': '<definitions/>', 'test.scenarios.json': JSON.stringify(SCENARIOS) })
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('creates a viewer with the path simulation for the engine', async () => {
    await mountRendered({ engine: 'camunda7' })

    expect(bpmnJs.lastViewer().options).toMatchObject({
      additionalModules: ['path-simulation'],
      moddleExtensions: { camunda: { name: 'camunda' } },
      dataSimulation: { engine: 'camunda7' },
    })
  })

  it('marks the path for the given variables once the diagram is rendered', async () => {
    await mountRendered({ variables: { orderTotal: 6800, creditworthy: true } })

    expect(pathSimulation.simulate).toHaveBeenCalledWith({ orderTotal: 6800, creditworthy: true })
  })

  it('offers a control for every variable the conditions read, by its value', async () => {
    const wrapper = await mountRendered({ variables: { orderTotal: 6800, creditworthy: true } })

    expect(wrapper.find('.data-pill-more').text()).toBe('4 inputs')
    expect(await fieldNames(wrapper)).toEqual(['creditworthy', 'orderTotal', 'accessories', 'customer'])
    expect(wrapper.find('input[name="creditworthy"]').attributes('type')).toBe('checkbox')
    expect(wrapper.find('input[name="orderTotal-slider"]').attributes()).toMatchObject({ type: 'range', min: '0', max: '20000' })
    expect(wrapper.find('input[name="customer"]').attributes('type')).toBe('text')
  })

  it('sits inside the tile with its controls inline when they fit, and keeps the tile at its height', async () => {
    const wrapper = await mountRendered({ variables: { orderTotal: 1290 }, controls: ['orderTotal'] })

    expect(wrapper.find('.diagram-modeler-preview .data-pill-anchor.data-pill--tile').exists()).toBe(true)
    expect(wrapper.find('.data-pill-var[data-name="orderTotal"] input[name="orderTotal-slider"]').exists()).toBe(true)
    expect(wrapper.find('.diagram-modeler-preview').attributes('style')).toContain('height: 100%')
    expect(wrapper.attributes('style')).toContain('height: 400px')
  })

  it('marks the path again when the audience moves a slider', async () => {
    const wrapper = await mountRendered({ variables: { orderTotal: 1290, creditworthy: true } })
    await openDrawer(wrapper)

    await wrapper.find('input[name="orderTotal-slider"]').setValue('7000')

    expect(lastSimulatedVariables()).toEqual({ orderTotal: 7000, creditworthy: true })
    expect((wrapper.find('input[name="orderTotal"]').element as HTMLInputElement).value).toBe('7000')
  })

  it('fills the slider track up to the value', async () => {
    const wrapper = await mountRendered({ variables: { orderTotal: 6800 } })
    await openDrawer(wrapper)

    const slider = wrapper.find('input[name="orderTotal-slider"]').element as HTMLInputElement
    expect(slider.style.getPropertyValue('--data-control-fill')).toBe('34%')
  })

  it('takes fixed slider bounds from ranges', async () => {
    const wrapper = await mountRendered({ variables: { orderTotal: 1290 }, ranges: { orderTotal: { max: 8000, step: 100 } } })
    await openDrawer(wrapper)

    expect(pathSimulation.deriveVariables).toHaveBeenLastCalledWith({ orderTotal: 1290 }, { ranges: { orderTotal: { max: 8000, step: 100 } } })
    expect(wrapper.find('input[name="orderTotal-slider"]').attributes()).toMatchObject({ min: '0', max: '8000', step: '100' })
  })

  it('marks the path again when a switch is toggled', async () => {
    const wrapper = await mountRendered({ variables: { orderTotal: 1290, creditworthy: true } })
    await openDrawer(wrapper)

    await wrapper.find('input[name="creditworthy"]').setValue(false)

    expect(lastSimulatedVariables()).toMatchObject({ creditworthy: false })
  })

  it('takes a text value only once it parses', async () => {
    const wrapper = await mountRendered({ variables: { accessories: [] } })
    await openDrawer(wrapper)
    const accessories = wrapper.find('input[name="accessories"]')

    await accessories.setValue('["lock"')
    expect(accessories.classes()).toContain('is-invalid')
    expect(lastSimulatedVariables()).toEqual({ accessories: [] })

    await accessories.setValue('["lock"]')
    expect(accessories.classes()).not.toContain('is-invalid')
    expect(lastSimulatedVariables()).toEqual({ accessories: ['lock'] })
  })

  it('shows only the listed controls', async () => {
    const wrapper = await mountRendered({ variables: { orderTotal: 1290 }, controls: ['orderTotal'] })

    expect(await fieldNames(wrapper)).toEqual(['orderTotal'])
  })

  it('shows no data pill with controls="none" and nothing else to show', async () => {
    const wrapper = await mountRendered({ variables: { orderTotal: 1290 }, controls: 'none' })

    expect(wrapper.find('.data-pill-anchor').exists()).toBe(false)
    expect(pathSimulation.simulate).toHaveBeenCalled()
  })

  describe('with scenarios', () => {
    it('starts from the first scenario after its task results ran through the output mappings', async () => {
      await mountRendered({ scenariosFilePath: 'test.scenarios.json', variables: { insurance: false } })

      const [scenario, fallbacks] = pathSimulation.variablesOf.mock.lastCall!
      expect(scenario?.id).toBe('small-order')
      expect(fallbacks.map(candidate => candidate.id)).toEqual(['small-order', 'large-order'])
      expect(lastSimulatedVariables()).toEqual({ insurance: false, orderTotal: 1290, accessories: [], score: 720, creditworthy: true })
    })

    it('switches the variables to the scenario picked in the dropdown', async () => {
      const wrapper = await mountRendered({ scenariosFilePath: 'test.scenarios.json' })

      await wrapper.find('select[aria-label="Scenario"]').setValue('large-order')

      expect(lastSimulatedVariables()).toMatchObject({ orderTotal: 6890, score: 680 })
    })

    it('starts from the scenario named by scenario', async () => {
      const wrapper = await mountRendered({ scenariosFilePath: 'test.scenarios.json', scenario: 'large-order' })

      expect((wrapper.find('select[aria-label="Scenario"]').element as HTMLSelectElement).value).toBe('large-order')
      expect(lastSimulatedVariables()).toMatchObject({ orderTotal: 6890, score: 680 })
    })

    it('reports a scenario the file does not hold and starts from the first one', async () => {
      const wrapper = await mountRendered({ scenariosFilePath: 'test.scenarios.json', scenario: 'medium-order' })

      expect(wrapper.text()).toContain('Unknown scenario "medium-order"')
      expect(lastSimulatedVariables()).toMatchObject({ orderTotal: 1290 })
    })

    it('offers "No data" before the scenarios', async () => {
      const wrapper = await mountRendered({ scenariosFilePath: 'test.scenarios.json' })

      expect(wrapper.findAll('select[aria-label="Scenario"] option').map(option => option.text())).toEqual(['No data', 'Small order', 'Large order'])
    })

    it('offers no scenario choice for a single scenario', async () => {
      mockFetchFiles({ 'test.bpmn': '<definitions/>', 'single.scenarios.json': JSON.stringify({ scenarios: [SCENARIOS.scenarios[0]] }) })
      const wrapper = await mountRendered({ scenariosFilePath: 'single.scenarios.json' })

      expect(wrapper.find('select[aria-label="Scenario"]').exists()).toBe(false)
      expect(lastSimulatedVariables()).toMatchObject({ orderTotal: 1290 })
    })

    it('starts without data with scenario="none": the diagram unmarked, every control unset', async () => {
      const wrapper = await mountRendered({ scenariosFilePath: 'test.scenarios.json', scenario: 'none', variables: { insurance: false } })

      expect(pathSimulation.simulate).not.toHaveBeenCalled()
      expect(pathSimulation.clear).toHaveBeenCalled()
      expect((wrapper.find('select[aria-label="Scenario"]').element as HTMLSelectElement).selectedOptions[0].text).toBe('No data')
      expect(await fieldNames(wrapper)).toEqual(['creditworthy', 'orderTotal', 'accessories', 'customer'])
      const creditworthy = wrapper.find('input[name="creditworthy"]').element as HTMLInputElement
      expect(creditworthy.indeterminate).toBe(true)
      expect(wrapper.find('.data-control-switch-value').text()).toBe('–')
      expect((wrapper.find('input[name="orderTotal"]').element as HTMLInputElement).value).toBe('')
      expect(wrapper.find('input[name="orderTotal-slider"]').classes()).toContain('is-unset')
      expect(gatewayNotices()).toEqual([])
    })

    it('marks the path from the first value set without data, the other controls staying unset', async () => {
      const wrapper = await mountRendered({ scenariosFilePath: 'test.scenarios.json', scenario: 'none' })
      await openDrawer(wrapper)

      await wrapper.find('input[name="creditworthy"]').setValue(true)

      expect(lastSimulatedVariables()).toEqual({ score: 680, creditworthy: true })
      expect(gatewayNotices()).toEqual(['Credit OK? needs orderTotal'])
      expect(wrapper.find('input[name="orderTotal-slider"]').classes()).toContain('is-unset')
    })

    it('keeps the variables without a control on "No data": from the variables, else from the scenarios', async () => {
      const wrapper = await mountRendered({
        scenariosFilePath: 'test.scenarios.json',
        scenario: 'none',
        controls: ['creditworthy'],
        variables: { orderTotal: 900 },
      })

      expect(pathSimulation.simulate).not.toHaveBeenCalled()
      await openDrawer(wrapper)
      await wrapper.find('input[name="creditworthy"]').setValue(true)

      expect(lastSimulatedVariables()).toEqual({ orderTotal: 900, accessories: [], score: 680, creditworthy: true })
    })

    it('fills the controls from a picked scenario, and empties them again on "No data"', async () => {
      const wrapper = await mountRendered({ scenariosFilePath: 'test.scenarios.json', scenario: 'none' })

      await openDrawer(wrapper)
      await wrapper.find('select[aria-label="Scenario"]').setValue('large-order')
      expect(lastSimulatedVariables()).toMatchObject({ orderTotal: 6890 })
      expect(wrapper.find('input[name="orderTotal-slider"]').classes()).not.toContain('is-unset')

      pathSimulation.clear.mockClear()
      await wrapper.find('select[aria-label="Scenario"]').setValue('')
      expect(pathSimulation.clear).toHaveBeenCalled()
      expect((wrapper.find('input[name="orderTotal"]').element as HTMLInputElement).value).toBe('')
    })

    it('reports scenarios that cannot be loaded and still marks the path', async () => {
      const wrapper = await mountRendered({ scenariosFilePath: 'missing.json', variables: { orderTotal: 1290 } })

      expect(wrapper.text()).toContain('Failed to load the scenarios: Failed to fetch BPMN file: 404')
      expect(lastSimulatedVariables()).toEqual({ orderTotal: 1290 })
    })
  })

  describe('with steps', () => {
    const steps = [{ orderTotal: 3000 }, { orderTotal: 6800 }]

    it('registers one slide click per step', async () => {
      await mountRendered({ variables: { orderTotal: 1290 }, steps })

      expect(slide.register).toHaveBeenCalledWith(expect.stringMatching(/^bpmn-path-steps-/), { delta: 0, max: 2 })
    })

    it('applies every step up to the current click over the variables', async () => {
      await mountRendered({ variables: { orderTotal: 1290, creditworthy: true }, steps })
      expect(lastSimulatedVariables()).toEqual({ orderTotal: 1290, creditworthy: true })

      slide.clicks.value = 2
      await settle()

      expect(lastSimulatedVariables()).toEqual({ orderTotal: 6800, creditworthy: true })
    })

    it('unregisters its clicks when it is unmounted', async () => {
      const wrapper = await mountRendered({ steps })

      wrapper.unmount()

      expect(slide.unregister).toHaveBeenCalledWith(slide.register.mock.calls[0][0])
    })

    it('registers no clicks without steps', async () => {
      await mountRendered()

      expect(slide.register).not.toHaveBeenCalled()
    })
  })

  it('marks a gateway on the path that cannot decide, with the reason as its tooltip', async () => {
    await mountRendered({ controls: 'none', variables: { orderTotal: 'unknown' } })

    expect(bpmnJs.lastViewer().canvas.marked('path-gateway--undecided')).toEqual(['Gateway_Credit'])
    expect(gatewayNotices()).toEqual(['Credit OK? cannot decide: orderTotal is not a number'])
  })

  it('marks a gateway that waits for a variable with what it needs', async () => {
    await mountRendered({ variables: { creditworthy: true } })

    expect(lastSimulatedVariables()).toEqual({ creditworthy: true })
    expect(gatewayNotices()).toEqual(['Credit OK? needs orderTotal'])
  })

  it('marks no gateway while every gateway decides', async () => {
    await mountRendered({ variables: { orderTotal: 6800 } })

    expect(bpmnJs.lastViewer().canvas.marked('path-gateway--undecided')).toEqual([])
    expect(gatewayNotices()).toEqual([])
  })

  it('drops the marker once the variable holds a number', async () => {
    const wrapper = await mountRendered({ variables: { orderTotal: 'unknown' } })
    expect(bpmnJs.lastViewer().canvas.marked('path-gateway--undecided')).toEqual(['Gateway_Credit'])
    await openDrawer(wrapper)

    await wrapper.find('input[name="orderTotal"]').setValue('1290')

    expect(lastSimulatedVariables()).toEqual({ orderTotal: 1290 })
    expect(bpmnJs.lastViewer().canvas.marked('path-gateway--undecided')).toEqual([])
  })

  it('marks the path on the new viewer when the deck turns dark', async () => {
    const wrapper = await mountRendered({ variables: { orderTotal: 6800 } })
    await openDrawer(wrapper)
    await wrapper.find('input[name="orderTotal-slider"]').setValue('2000')
    pathSimulation.simulate.mockClear()

    document.documentElement.classList.add('dark')
    await settle()

    expect(wrapper.classes()).toContain('diagram-theme-dark')
    expect(bpmnJs.viewers).toHaveLength(2)
    expect(lastSimulatedVariables()).toEqual({ orderTotal: 2000 })
  })

  it('drops its card with frame="none"', async () => {
    const wrapper = await mountRendered({ frame: 'none' })

    expect(wrapper.classes()).toContain('diagram-tile--frameless')
    expect(wrapper.classes()).not.toContain('diagram-tile--card')
  })

  describe('Open', () => {
    async function openWorkspace(props: Record<string, unknown> = {}) {
      const wrapper = await mountRendered({ variables: { orderTotal: 6800 }, controls: ['orderTotal'], ...props })
      document.body.querySelector<HTMLButtonElement>('button[title="Open"]')!.click()
      await settle()
      return wrapper
    }

    it('opens a modeler in Path, with Model next to it, and the data pill bottom-left with the same values', async () => {
      await openWorkspace()

      const modes = [...document.body.querySelectorAll('.workspace-modes button')]
      expect(modes.map(mode => [mode.textContent, mode.getAttribute('aria-pressed')])).toEqual([['Model', 'false'], ['Path', 'true']])
      expect(bpmnJs.lastModeler().options.additionalModules).toEqual(['path-simulation'])
      expect(bpmnJs.lastModeler().options.dataSimulation).toEqual({ engine: 'zeebe' })
      const input = document.body.querySelector<HTMLInputElement>('.diagram-workspace .workspace-bottom-left .data-pill--workspace input[name="orderTotal"]')
      expect(input?.value).toBe('6800')
    })

    it('shares one state: a value set in the workspace is on the tile after Done', async () => {
      const wrapper = await openWorkspace()
      const input = document.body.querySelector<HTMLInputElement>('.diagram-workspace input[name="orderTotal"]')!
      input.value = '2400'
      input.dispatchEvent(new Event('input'))
      await settle()
      expect(lastSimulatedVariables()).toEqual({ orderTotal: 2400 })

      document.body.querySelector<HTMLButtonElement>('.workspace-done')!.click()
      await settle()

      expect(document.body.querySelector('.diagram-workspace')).toBeNull()
      expect((wrapper.find('input[name="orderTotal"]').element as HTMLInputElement).value).toBe('2400')
    })

    it('marks the path on the modeler and follows every edit', async () => {
      await openWorkspace()
      const simulations = pathSimulation.simulate.mock.calls.length

      bpmnJs.lastModeler().fire('commandStack.changed')
      await settle()

      // On the modeler, and on the tile underneath.
      expect(pathSimulation.simulate).toHaveBeenCalledTimes(simulations + 2)
    })

    it('reads engine as the language of the conditions: no properties panel', async () => {
      await openWorkspace({ engine: 'camunda7' })

      expect(bpmnJs.lastModeler().options.dataSimulation).toEqual({ engine: 'camunda7' })
      expect(bpmnJs.lastModeler().options).not.toHaveProperty('propertiesPanel')
      expect(document.body.querySelector('button[title="Properties"]')).toBeNull()
    })
  })
})
