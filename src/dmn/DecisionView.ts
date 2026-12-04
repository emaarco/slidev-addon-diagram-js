import { type Ref, computed, ref, shallowRef } from 'vue'
import { type DecisionEvaluation, DecisionSimulation, type DecisionValues } from './DecisionSimulation'

// A decision the user can pick on the DRD to simulate it.
export interface DecisionChoice {
  readonly id: string
  readonly name: string
}

// One evaluation of the open decision (its result once every input has a value, what its required decisions
// answered), or why it could not be evaluated (an edited cell that is no FEEL).
type DecisionRun = DecisionEvaluation | { readonly error: string }

/**
 * The decision one view simulates (the tile's table or the workspace's open table) over the values the tile and the
 * workspace share. On a DRD with several decisions it asks to pick one instead.
 */
export class DecisionView {
  readonly simulation = shallowRef<DecisionSimulation | null>(null)
  readonly choices = shallowRef<readonly DecisionChoice[]>([])
  // Why the decision cannot be simulated: it has no table, or the table does not parse.
  readonly error = ref<string | null>(null)
  private pickHandler: (id: string) => void = () => {}

  constructor(private readonly values: Readonly<Ref<DecisionValues>>) {}

  // The open decision evaluated over the current values; null without a decision.
  readonly run = computed<DecisionRun | null>(() => {
    const simulation = this.simulation.value
    if (!simulation) return null
    try {
      return simulation.evaluate(this.values.value)
    } catch (err) {
      return { error: err instanceof Error ? err.message : String(err) }
    }
  })

  // The rules to mark: the result, once every input has a value; null before that and when the run failed.
  readonly result = computed(() => {
    const run = this.run.value
    return run && 'result' in run ? run.result : null
  })

  open(dmnXml: string, decisionId?: string): void {
    this.choices.value = []
    try {
      this.simulation.value = new DecisionSimulation(dmnXml, decisionId)
      this.error.value = null
    } catch (err) {
      this.simulation.value = null
      this.error.value = err instanceof Error ? err.message : String(err)
    }
  }

  askToPick(choices: readonly DecisionChoice[], onPick: (id: string) => void): void {
    this.simulation.value = null
    this.error.value = null
    this.choices.value = choices
    this.pickHandler = onPick
  }

  pick(id: string): void {
    this.pickHandler(id)
  }

  // Nothing to simulate, and why (a diagram without a decision table).
  cannotSimulate(reason: string): void {
    this.clear()
    this.error.value = reason
  }

  clear(): void {
    this.simulation.value = null
    this.error.value = null
    this.choices.value = []
    this.pickHandler = () => {}
  }
}
