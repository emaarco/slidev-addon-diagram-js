import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PathVariable } from '@emaarco/bpmn-js-data-simulation'
import type { PathSimulationTarget } from '../../../src/bpmn/PathSimulationTarget'
import { BpmnScenarioData, NO_DATA } from '../../../src/bpmn/BpmnScenarioData'

const SCENARIOS = {
  scenarios: [
    { id: 'small-order', name: 'Small order', variables: { orderTotal: 1290, customer: 'Ada' } },
    { id: 'large-order', name: 'Large order', variables: { orderTotal: 6890, customer: 'Grace' } },
  ],
}

function fakeTarget(variables: PathVariable[] = [{ name: 'orderTotal', type: 'number', range: { min: 0, max: 10, step: 1 } }]) {
  return {
    simulate: vi.fn(() => ({ taken: ['a', 'b'], skipped: ['c'], decisions: {}, measures: {} })),
    clear: vi.fn(),
    variablesReadByConditions: vi.fn(() => variables),
    variablesOf: vi.fn((scenario?: { variables: object }) => ({ ...scenario?.variables })),
    elementName: vi.fn((id: string) => id),
  } satisfies PathSimulationTarget
}

function mockScenariosFile(response: () => Promise<unknown>) {
  const fetchMock = vi.fn(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function withScenarios(options: { scenario?: string; controls?: 'auto' | 'none' | string[]; variables?: Record<string, unknown> } = {}) {
  mockScenariosFile(() => Promise.resolve({ ok: true, text: () => Promise.resolve(JSON.stringify(SCENARIOS)) }))
  return new BpmnScenarioData(() => ({ scenariosFilePath: 'test.scenarios.json', controls: 'auto', ...options }))
}

describe('BpmnScenarioData', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('starts from the first scenario and marks the path on every target that marks', async () => {
    const data = withScenarios()
    const tile = fakeTarget()
    const workspace = fakeTarget()

    await data.attach(tile, 'tile', true)
    await data.attach(workspace, 'workspace', false)

    expect(data.scenarioId.value).toBe('small-order')
    expect(tile.simulate).toHaveBeenLastCalledWith({ orderTotal: 1290, customer: 'Ada' })
    expect(workspace.simulate).not.toHaveBeenCalled()

    data.setMarking(workspace, true)
    expect(workspace.simulate).toHaveBeenLastCalledWith({ orderTotal: 1290, customer: 'Ada' })
    data.detach(workspace)
    expect(workspace.clear).toHaveBeenCalled()
  })

  it('names the variables from the workspace while it is open, even when the tile renders again', async () => {
    const data = withScenarios()
    const tile = fakeTarget()
    const workspace = fakeTarget([
      { name: 'orderTotal', type: 'number', range: { min: 0, max: 10, step: 1 } },
      { name: 'testSize', type: 'number', range: { min: 0, max: 10, step: 1 } },
    ])
    await data.attach(tile, 'tile', true)
    await data.attach(workspace, 'workspace', false)

    await data.attach(fakeTarget(), 'tile', true)

    expect(data.source.value).toBe(workspace)
    expect(data.controlled.value.map(variable => variable.name)).toEqual(['orderTotal', 'testSize'])
    data.detach(workspace)
    expect(data.controlled.value.map(variable => variable.name)).toEqual(['orderTotal'])
  })

  it('gives no variable a control with controls="none", and only the listed ones plus those an edit adds', async () => {
    const twoVariables: PathVariable[] = [{ name: 'orderTotal', type: 'boolean' }, { name: 'customer', type: 'text' }]
    const none = withScenarios({ controls: 'none' })
    await none.attach(fakeTarget(twoVariables), 'tile', true)
    expect(none.controlled.value).toEqual([])

    const listed = withScenarios({ controls: ['customer'] })
    await listed.attach(fakeTarget(twoVariables), 'tile', true)
    expect(listed.controlled.value.map(variable => variable.name)).toEqual(['customer'])

    await listed.attach(fakeTarget([...twoVariables, { name: 'added', type: 'boolean' }]), 'workspace', false)
    expect(listed.controlled.value.map(variable => variable.name)).toEqual(['customer', 'added'])
  })

  it('does not take a target in that was detached while the scenarios loaded', async () => {
    const data = withScenarios()
    const rebuilt = fakeTarget()

    const attaching = data.attach(rebuilt, 'tile', true)
    data.detach(rebuilt)
    await attaching

    expect(data.source.value).toBeNull()
    expect(rebuilt.simulate).not.toHaveBeenCalled()
  })

  it('reports scenarios it cannot load, still marks the path and tries the file again on the next load', async () => {
    const fetchMock = mockScenariosFile(() => Promise.resolve({ ok: false, status: 404 }))
    const data = new BpmnScenarioData(() => ({ scenariosFilePath: 'missing.json', controls: 'auto', variables: { orderTotal: 3 } }))
    const tile = fakeTarget()

    await data.attach(tile, 'tile', true)

    expect(data.error.value).toContain('Failed to load the scenarios')
    expect(tile.simulate).toHaveBeenLastCalledWith({ orderTotal: 3 })
    await expect(data.load()).rejects.toThrow()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('runs the token simulation with the scenario until a value changes, then with the values alone', async () => {
    const data = withScenarios({ variables: { insurance: false } })
    const target = fakeTarget()
    // The path reads the scenario after its task results and output mappings; the run applies those at the tasks.
    target.variablesOf.mockImplementation((scenario?: { variables: object }) => ({ ...scenario?.variables, creditworthy: true }))
    await data.attach(target, 'tile', false)
    expect(data.runData()).toEqual({ scenarioId: 'small-order', variables: { insurance: false, orderTotal: 1290, customer: 'Ada' } })

    data.update('orderTotal', 7000)

    expect(data.runData()).toEqual({ scenarioId: null, variables: { insurance: false, orderTotal: 7000, customer: 'Ada', creditworthy: true } })
    expect(data.isChanged('orderTotal')).toBe(true)
    expect(data.isChanged('customer')).toBe(false)
  })

  it('starts from the scenario once the file loads on a later try', async () => {
    mockScenariosFile(() => Promise.resolve({ ok: false, status: 503 }))
    const data = new BpmnScenarioData(() => ({ scenariosFilePath: 'test.scenarios.json', controls: 'auto' }))
    const tile = fakeTarget()
    await data.attach(tile, 'tile', true)
    expect(data.values.value).toEqual({})

    mockScenariosFile(() => Promise.resolve({ ok: true, text: () => Promise.resolve(JSON.stringify(SCENARIOS)) }))
    await data.attach(tile, 'tile', true)

    expect(data.error.value).toBeNull()
    expect(data.scenarioId.value).toBe('small-order')
    expect(tile.simulate).toHaveBeenLastCalledWith({ orderTotal: 1290, customer: 'Ada' })
  })

  it('runs the plain click-through on "No data" until a value is set, keeping the variables without a control', async () => {
    const data = withScenarios({ scenario: 'none', variables: { customer: 'Grace', orderTotal: 900 } })
    const target = fakeTarget()
    await data.attach(target, 'tile', true)

    expect(data.scenarioId.value).toBe(NO_DATA)
    expect(data.values.value).toEqual({ customer: 'Grace' })
    expect(data.runData()).toBeNull()
    expect(target.clear).toHaveBeenCalled()
    expect(data.path.value).toBeNull()

    data.update('orderTotal', 5)
    expect(data.runData()).toEqual({ scenarioId: null, variables: { customer: 'Grace', orderTotal: 5 } })
    expect(target.simulate).toHaveBeenLastCalledWith({ customer: 'Grace', orderTotal: 5 })
  })

  it('offers a choice of scenarios for several, or for one when the slide starts without data', async () => {
    const data = withScenarios()
    await data.load()
    expect(data.hasScenarioChoice.value).toBe(true)

    mockScenariosFile(() => Promise.resolve({ ok: true, text: () => Promise.resolve(JSON.stringify({ scenarios: [SCENARIOS.scenarios[0]] })) }))
    const single = new BpmnScenarioData(() => ({ scenariosFilePath: 'single.json', controls: 'auto' }))
    await single.load()
    expect(single.hasScenarioChoice.value).toBe(false)
  })

  it('takes a text only once it parses, and says so meanwhile', async () => {
    const data = withScenarios()
    await data.attach(fakeTarget([{ name: 'accessories', type: 'json' }]), 'tile', true)

    data.updateText('accessories', '[1, 2')
    expect(data.invalidTexts.value.has('accessories')).toBe(true)
    expect(data.values.value.accessories).toBeUndefined()

    data.updateText('accessories', '[1, 2]')
    expect(data.invalidTexts.value.has('accessories')).toBe(false)
    expect(data.values.value.accessories).toEqual([1, 2])
  })

  it('applies the steps reached so far over the scenario', async () => {
    const data = withScenarios()
    const tile = fakeTarget()
    await data.attach(tile, 'tile', true)

    data.setSteps([{ orderTotal: 7000 }, { customer: 'Linus' }])

    expect(tile.simulate).toHaveBeenLastCalledWith({ orderTotal: 7000, customer: 'Linus' })
    expect(data.isChanged('orderTotal')).toBe(false)
  })
})
