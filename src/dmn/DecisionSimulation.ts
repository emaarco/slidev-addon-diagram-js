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

// What one required decision handed to the simulated one.
interface RequiredDecisionResult {
  readonly decisionId: string
  readonly decisionName: string
  readonly value: unknown
}

// One input column of the table: the user sets it, or a required decision answers it.
interface DecisionColumn {
  readonly input: DmnInput
  // The id of the required decision that answers the column, or null when the user sets it.
  readonly answeredBy: string | null
}

// One evaluation: null while an input the user sets is still empty, with what each required decision answered.
export interface DecisionEvaluation {
  readonly result: EvaluationResult | null
  readonly required: readonly RequiredDecisionResult[]
}

/**
 * Simulates one decision table. A column a required decision answers (by its output name, or its name) is evaluated
 * from that decision first, as the DRD does; every other column is an input the user sets.
 */
export class DecisionSimulation {
  private readonly model: DecisionModel
  private readonly evaluator: DecisionTableEvaluator
  // Per input column: the required decision that answers it, or null when the user sets it.
  private readonly feeds: (DecisionSimulation | null)[]

  constructor(dmnXml: string, decisionId?: string, seen = new Set<string>()) {
    this.model = new DmnXmlReader().readDecisionTable(dmnXml, decisionId)
    this.evaluator = new DecisionTableEvaluator(this.model)
    // The decisions on the way here: a cycle stops, a decision two branches need is read in each.
    const above = new Set(seen).add(this.model.decisionId)
    const required = DecisionSimulation.requiredDecisionIds(dmnXml, this.model.decisionId)
      .filter(id => !above.has(id))
      .map(id => DecisionSimulation.tryRead(dmnXml, id, above))
      .filter((simulation): simulation is DecisionSimulation => simulation !== null)
    this.feeds = this.model.inputs.map(input => required.find(upstream => upstream.answers(input)) ?? null)
  }

  // The key an input's value is stored under: its expression (the variable it reads), else its label, else its id.
  static keyOf(input: DmnInput): string {
    return input.expression || input.label || input.id
  }

  get decisionId(): string {
    return this.model.decisionId
  }

  get decisionName(): string {
    return this.model.decisionName || this.model.decisionId
  }

  get outputs(): DecisionModel['outputs'] {
    return this.model.outputs
  }

  // The table's input columns, in order.
  get columns(): DecisionColumn[] {
    return this.model.inputs.map((input, index) => ({ input, answeredBy: this.feeds[index]?.decisionId ?? null }))
  }

  // The inputs the user sets, a required decision's own inputs included, each once and in column order.
  get inputs(): DmnInput[] {
    const inputs: DmnInput[] = []
    const keys = new Set<string>()
    this.model.inputs.forEach((input, index) => {
      const candidates = this.feeds[index]?.inputs ?? [input]
      candidates.forEach((candidate) => {
        const key = DecisionSimulation.keyOf(candidate)
        if (keys.has(key)) return
        keys.add(key)
        inputs.push(candidate)
      })
    })
    return inputs
  }

  // Evaluates the table once every input the user sets has a value (the evaluator coerces it to the column's type);
  // throws when a cell is no FEEL.
  evaluate(values: DecisionValues): DecisionEvaluation {
    const required: RequiredDecisionResult[] = []
    const columnValues = this.model.inputs.map((input, index): RawValue => {
      const upstream = this.feeds[index]
      if (!upstream) return values[DecisionSimulation.keyOf(input)]
      const upstreamEvaluation = upstream.evaluate(values)
      required.push(...upstreamEvaluation.required)
      const value = upstream.valueOf(upstreamEvaluation.result, input)
      required.push({ decisionId: upstream.decisionId, decisionName: upstream.decisionName, value })
      return value as RawValue
    })
    const isComplete = columnValues.every(value => !DecisionSimulation.isEmpty(value))
    return { result: isComplete ? this.evaluator.evaluate(columnValues) : null, required }
  }

  private static isEmpty(value: unknown): boolean {
    return value === undefined || value === null || value === ''
  }

  // The value this decision hands to a column: the aggregate, else the output the column names (its only one), or null
  // when no rule matched.
  private valueOf(result: EvaluationResult | null, column: DmnInput): unknown {
    if (!result) return null
    if (result.aggregation) return result.aggregation.value
    const named = this.model.outputs.find(output => output.name === column.expression.trim())
    const outputName = named?.name ?? (this.model.outputs.length === 1 ? this.model.outputs[0].name : null)
    const values = result.outputs.map(output => (outputName === null ? output : output[outputName]))
    if (!values.length) return null
    return values.length === 1 ? values[0] : values
  }

  private answers(input: DmnInput): boolean {
    const expression = input.expression.trim()
    if (!expression) return false
    return this.model.outputs.some(output => output.name === expression)
      || [this.model.decisionName, this.model.decisionId].includes(expression)
  }

  private static tryRead(dmnXml: string, decisionId: string, seen: Set<string>): DecisionSimulation | null {
    try {
      return new DecisionSimulation(dmnXml, decisionId, seen)
    } catch {
      // A required decision without a table (a literal expression) leaves its column to the user.
      return null
    }
  }

  private static requiredDecisionIds(dmnXml: string, decisionId: string): string[] {
    const document = new DOMParser().parseFromString(dmnXml, 'application/xml')
    const decision = [...document.getElementsByTagNameNS('*', 'decision')].find(element => element.getAttribute('id') === decisionId)
    if (!decision) return []
    // Only information requirements feed a column; an authority requirement names a decision too.
    return [...decision.getElementsByTagNameNS('*', 'informationRequirement')]
      .flatMap(requirement => [...requirement.getElementsByTagNameNS('*', 'requiredDecision')])
      .map(requirement => requirement.getAttribute('href')?.replace(/^#/, '') ?? '')
      .filter(Boolean)
  }
}
