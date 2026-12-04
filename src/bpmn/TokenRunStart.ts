import { watch } from 'vue'
import type { BpmnScenarioData } from './BpmnScenarioData'

interface DataSimulation {
  setEnabled(enabled: boolean): void
  selectScenario(scenarioId: string | null): void
  setStartVariables(variables: Record<string, unknown>): void
}

interface DataStartForm {
  open(startEvent: unknown, start: () => void): void
}

interface EventBus {
  on(event: string, listener: () => void): void
}

type ServiceLookup = (name: string) => unknown

/**
 * The token simulation's data comes from the data pill, not from the plugin's start dialog: ▶ on a start event starts
 * at once with the pill's scenario and values. Without data ("No data" before a value is set) the data simulation is
 * off and the run is the plain click-through; the plugin asks for the start data only while it is on, so the switch
 * follows the pill. Switching it restarts a running simulation: `quietly` lets a session keep its mode meanwhile.
 */
export class TokenRunStart {
  constructor(
    private readonly service: ServiceLookup,
    private readonly data: BpmnScenarioData,
    private readonly quietly: (change: () => void) => void = change => change(),
  ) {}

  install(): void {
    const dataSimulation = this.service('dataSimulation') as DataSimulation
    const startForm = this.service('dataStartForm') as DataStartForm
    startForm.open = (_startEvent, start) => {
      const run = this.data.runData()
      if (run) {
        dataSimulation.selectScenario(run.scenarioId)
        dataSimulation.setStartVariables(run.variables)
      }
      start()
    }
    const stop = watch(() => this.data.runData() !== null, (hasData) => {
      this.quietly(() => dataSimulation.setEnabled(hasData))
    }, { immediate: true })
    ;(this.service('eventBus') as EventBus).on('diagram.destroy', stop)
  }
}
