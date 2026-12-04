import { shallowRef } from 'vue'
import type { RawValue } from '@emaarco/dmn-js-simulation'
import type { DecisionValues } from './DecisionSimulation'
import { DecisionView } from './DecisionView'

/**
 * The simulation data of one DMN tile, shared by the tile and its workspace: the input values by variable. The tile
 * and the workspace each simulate their own decision over them.
 */
export class DecisionData {
  readonly values = shallowRef<DecisionValues>({})
  readonly tile = new DecisionView(this.values)
  readonly workspace = new DecisionView(this.values)

  update(key: string, value: RawValue): void {
    this.values.value = { ...this.values.value, [key]: value }
  }

  reset(): void {
    this.values.value = {}
  }
}
