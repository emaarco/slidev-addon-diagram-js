import { shallowRef } from 'vue'
import { type DmnInput, type RawValue, isNumericType } from '@emaarco/dmn-js-simulation'
import type { DataField } from '../shared/lib/dataPill'
import { DecisionSimulation, type DecisionValues } from './DecisionSimulation'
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

  // An input starts empty: any value set is a change.
  isChanged(key: string): boolean {
    const value = this.values.value[key]
    return value !== undefined && value !== null && value !== ''
  }

  get isAnyChanged(): boolean {
    return Object.keys(this.values.value).some(key => this.isChanged(key))
  }

  // The control of one input: the values its rules test for (true and false for a boolean) as suggestions, any other
  // value can be typed too, to show a value none of the rules expects; else a field, numeric for a number type, marked
  // while its text is no number. The evaluator coerces the text to the column's type.
  fieldOf(input: DmnInput): DataField {
    const name = DecisionSimulation.keyOf(input)
    const options = input.options.length ? DecisionData.singleValues(input.options) : (input.typeRef === 'boolean' ? ['true', 'false'] : [])
    const value = this.values.value[name]
    const text = value === undefined || value === null ? '' : String(value)
    const isNumber = !options.length && isNumericType(input.typeRef)
    return {
      name,
      label: input.label || name,
      kind: options.length ? 'choice' : isNumber ? 'number' : 'text',
      text,
      options,
      changed: this.isChanged(name),
      invalid: isNumber && text.trim() !== '' && !Number.isFinite(Number(text)),
      hint: input.typeRef,
    }
  }

  // The reader lists an entry that tests several values (`"Fall","Winter"`) as one option: each value once.
  private static singleValues(options: readonly string[]): string[] {
    return [...new Set(options.flatMap(option => option.split(/"\s*,\s*"/)))]
  }
}
