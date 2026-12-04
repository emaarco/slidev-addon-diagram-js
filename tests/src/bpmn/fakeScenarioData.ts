import { vi } from 'vitest'
import type { BpmnScenarioData } from '../../../src/bpmn/BpmnScenarioData'

/** A stand-in for the data a BPMN tile shares with its workspace. */
export function fakeScenarioData(scenariosJson: unknown = undefined) {
  return {
    load: vi.fn(async () => {}),
    scenariosJson,
    attach: vi.fn(async () => {}),
    detach: vi.fn(),
    setMarking: vi.fn(),
    modelChanged: vi.fn(),
    runData: vi.fn(() => null),
  } as unknown as BpmnScenarioData & Record<'load' | 'attach' | 'detach' | 'setMarking' | 'modelChanged' | 'runData', ReturnType<typeof vi.fn>>
}

/** The data simulation's services TokenRunStart replaces and switches. */
export function fakeDataSimulationServices() {
  return {
    dataSimulation: { setEnabled: vi.fn(), selectScenario: vi.fn(), setStartVariables: vi.fn() },
    dataStartForm: { open: vi.fn() },
  }
}
