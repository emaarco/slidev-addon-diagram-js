import { describe, expect, it, vi } from 'vitest'
import { nextTick, shallowRef } from 'vue'
import type { BpmnScenarioData } from '../../../src/bpmn/BpmnScenarioData'
import { TokenRunStart } from '../../../src/bpmn/TokenRunStart'

type RunData = { scenarioId: string | null; variables: Record<string, unknown> } | null

function setUp(initial: RunData) {
  const run = shallowRef<RunData>(initial)
  const data = { runData: () => run.value } as unknown as BpmnScenarioData
  const listeners = new Map<string, () => void>()
  const services: Record<string, any> = {
    dataSimulation: { setEnabled: vi.fn(), selectScenario: vi.fn(), setStartVariables: vi.fn() },
    dataStartForm: { open: vi.fn() },
    eventBus: { on: vi.fn((event: string, listener: () => void) => listeners.set(event, listener)) },
  }
  const quietly = vi.fn((change: () => void) => change())
  new TokenRunStart(name => services[name], data, quietly).install()
  return { run, services, quietly, destroy: () => listeners.get('diagram.destroy')!() }
}

describe('TokenRunStart', () => {
  it('starts at once with the scenario and values instead of opening the start dialog', () => {
    const { services } = setUp({ scenarioId: 'small-order', variables: { orderTotal: 1290 } })
    const start = vi.fn()

    services.dataStartForm.open({ id: 'Start' }, start)

    expect(services.dataSimulation.selectScenario).toHaveBeenCalledWith('small-order')
    expect(services.dataSimulation.setStartVariables).toHaveBeenCalledWith({ orderTotal: 1290 })
    expect(start).toHaveBeenCalled()
  })

  it('switches the data simulation off without data and on again once there is data, quietly', async () => {
    const { run, services, quietly } = setUp(null)
    expect(services.dataSimulation.setEnabled).toHaveBeenLastCalledWith(false)

    run.value = { scenarioId: null, variables: { orderTotal: 5 } }
    await nextTick()

    expect(services.dataSimulation.setEnabled).toHaveBeenLastCalledWith(true)
    expect(quietly).toHaveBeenCalledTimes(2)
  })

  it('stops following the data once the diagram is destroyed', async () => {
    const { run, services, destroy } = setUp(null)

    destroy()
    run.value = { scenarioId: null, variables: { orderTotal: 5 } }
    await nextTick()

    expect(services.dataSimulation.setEnabled).toHaveBeenCalledTimes(1)
  })
})
