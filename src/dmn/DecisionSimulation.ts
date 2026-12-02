import {
  type DecisionModel,
  type EvaluationResult,
  type RawValue,
  DecisionTableEvaluator,
  DmnXmlReader,
} from '@emaarco/dmn-js-simulation'

export class DecisionSimulation {
  private readonly model: DecisionModel
  private readonly evaluator: DecisionTableEvaluator

  constructor(dmnXml: string, decisionId?: string) {
    this.model = new DmnXmlReader().readDecisionTable(dmnXml, decisionId)
    this.evaluator = new DecisionTableEvaluator(this.model)
  }

  get inputs(): DecisionModel['inputs'] {
    return this.model.inputs
  }

  emptyValues(): RawValue[] {
    return this.model.inputs.map(() => '')
  }

  evaluate(values: RawValue[]): EvaluationResult {
    return this.evaluator.evaluate(values)
  }
}
