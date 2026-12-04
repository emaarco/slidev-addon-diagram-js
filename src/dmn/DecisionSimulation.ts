import {
  type DecisionModel,
  type DmnInput,
  type EvaluationResult,
  type RawValue,
  DecisionTableEvaluator,
  DmnXmlReader,
} from '@emaarco/dmn-js-simulation'

// The input values by variable (`DecisionSimulation.keyOf`): the tile and the workspace share them across edits that
// add, drop or reorder columns.
export type DecisionValues = Readonly<Record<string, RawValue>>

export class DecisionSimulation {
  private readonly model: DecisionModel
  private readonly evaluator: DecisionTableEvaluator

  constructor(dmnXml: string, decisionId?: string) {
    this.model = new DmnXmlReader().readDecisionTable(dmnXml, decisionId)
    this.evaluator = new DecisionTableEvaluator(this.model)
  }

  // The key an input's value is stored under: its expression (the variable it reads), else its label, else its id.
  static keyOf(input: DmnInput): string {
    return input.expression || input.label || input.id
  }

  get inputs(): DecisionModel['inputs'] {
    return this.model.inputs
  }

  // An input without a value counts as no value: a catch-all entry matches it, a concrete test does not.
  evaluate(values: DecisionValues): EvaluationResult {
    return this.evaluator.evaluate(this.model.inputs.map(input => values[DecisionSimulation.keyOf(input)] ?? ''))
  }
}
