import { computed, ref, shallowRef } from 'vue'
import {
  type NumberRange,
  type PathVariable,
  type Scenario,
  ScenarioParser,
  type SimulatedPath,
  type StartField,
  StartFieldCodec,
  type Variables,
} from '@emaarco/bpmn-js-data-simulation'
import { DiagramFileLoader } from '../shared/lib/DiagramFileLoader'
import type { PathSimulationTarget } from './PathSimulationTarget'

interface BpmnScenarioDataOptions {
  variables?: Variables
  scenariosFilePath?: string
  // A scenario id to start from, or 'none' for empty controls.
  scenario?: string
  controls: 'auto' | 'none' | readonly string[]
  ranges?: Record<string, Partial<NumberRange>>
}

// The data a token simulation starts with: the scenario (with its task results) and the start variables.
interface TokenRunData {
  readonly scenarioId: string | null
  readonly variables: Variables
}

// Where a diagram renders: the workspace's modeler is edited, so it names the variables while it is open.
type TargetPlace = 'tile' | 'workspace'

// The scenario select's value for no data: every control unset, the diagram unmarked until one is set.
export const NO_DATA = ''

/**
 * The data of one BPMN tile, shared by the tile and its workspace: the scenarios, the chosen one, the variables and
 * the marked path. Diagrams join as targets: the workspace's (else the tile's) names the variables, and every target
 * that marks gets the path.
 */
export class BpmnScenarioData {
  readonly scenarios = shallowRef<Scenario[]>([])
  readonly scenarioId = ref(NO_DATA)
  readonly values = shallowRef<Variables>({})
  // A text the user typed that does not parse yet, by variable: the value stays the last one that did.
  readonly invalidTexts = shallowRef<ReadonlySet<string>>(new Set())
  readonly path = shallowRef<SimulatedPath | null>(null)
  readonly error = ref<string | null>(null)
  // Whether a control was set since the values were last reset; "No data" stays unmarked until then.
  private readonly touched = ref(false)
  private readonly baseline = shallowRef<Variables>({})
  private readonly revision = ref(0)
  private readonly targets = shallowRef<{ target: PathSimulationTarget; place: TargetPlace }[]>([])
  private readonly markers = new Set<PathSimulationTarget>()
  private readonly arriving = new Set<PathSimulationTarget>()
  private readonly loader = new DiagramFileLoader('BPMN')
  private readonly codec = new StartFieldCodec()
  private rawScenarios: unknown = undefined
  private loading: Promise<void> | null = null
  private started = false
  private reachedSteps: Variables[] = []
  // The variables the conditions read when the first diagram arrived; a listed `controls` picks among these.
  private variablesAtStart = new Set<string>()

  constructor(private readonly options: () => BpmnScenarioDataOptions) {}

  // The diagram that names the variables: the newest in the workspace, else the newest on the tile.
  readonly source = computed(() => {
    const targets = this.targets.value
    const newest = (place: TargetPlace) => targets.filter(candidate => candidate.place === place).pop()?.target
    return newest('workspace') ?? newest('tile') ?? null
  })

  // The variables that get a control, typed by their current value: every one the conditions read (`auto`), none, or
  // the listed ones; a variable an edit adds always gets one, so a condition typed in the modeler can be tried at once.
  readonly controlled = computed<PathVariable[]>(() => {
    void this.revision.value
    const variables = this.source.value?.variablesReadByConditions(this.values.value, this.options().ranges) ?? []
    return variables.filter(variable => this.hasControl(variable.name))
  })

  // One scenario alone needs no choice, unless the slide starts without data and has to reach it.
  readonly hasScenarioChoice = computed(() => this.scenarios.value.length > 1 || (this.scenarios.value.length > 0 && this.options().scenario === 'none'))

  private readonly showsNoData = computed(() => this.scenarios.value.length > 0 && this.scenarioId.value === NO_DATA)

  // The scenarios file as read, for the data simulation's own store (task results).
  get scenariosJson(): unknown {
    return this.rawScenarios
  }

  // Loads the scenarios file once; a failed load rejects (and says why in `error`) and is tried again on the next call.
  load(): Promise<void> {
    this.loading ??= this.loadScenarios().catch((error: unknown) => {
      this.loading = null
      throw error
    })
    return this.loading
  }

  // A diagram joins once the scenarios are loaded: it names the variables (see `source`) and, when it marks, shows the
  // path. A diagram detached meanwhile (a theme switch rebuilt it) does not join. Without its scenarios (`error` says
  // why) the path still follows the other variables.
  async attach(target: PathSimulationTarget, place: TargetPlace, marks: boolean): Promise<void> {
    this.arriving.add(target)
    await this.load().catch(() => {})
    if (!this.arriving.delete(target)) return
    this.targets.value = [...this.targets.value.filter(candidate => candidate.target !== target), { target, place }]
    if (marks) this.markers.add(target)
    if (!this.started) {
      this.started = true
      this.variablesAtStart = new Set(target.variablesReadByConditions({}).map(variable => variable.name))
      this.reset()
    } else if (marks) this.simulate()
  }

  detach(target: PathSimulationTarget): void {
    this.arriving.delete(target)
    this.targets.value = this.targets.value.filter(candidate => candidate.target !== target)
    this.setMarking(target, false)
  }

  setMarking(target: PathSimulationTarget, marks: boolean): void {
    if (marks) {
      this.markers.add(target)
      this.simulate()
    } else if (this.markers.delete(target)) target.clear()
  }

  // A target's model was edited: its variables and the path follow.
  modelChanged(): void {
    this.revision.value++
    this.simulate()
  }

  selectScenario(id: string): void {
    this.scenarioId.value = id
    this.reset()
  }

  update(name: string, value: unknown): void {
    this.touched.value = true
    this.values.value = { ...this.values.value, [name]: value }
    this.setInvalid(name, false)
    this.simulate()
  }

  // A text or JSON control: the value changes once the text parses.
  updateText(name: string, text: string): void {
    const parsed = this.codec.parse(this.startFieldOf(name), text)
    if (parsed.ok) this.update(name, parsed.value)
    else this.setInvalid(name, true)
  }

  // The text a text or JSON control shows for its value.
  textOf(name: string): string {
    return String(this.codec.format(this.startFieldOf(name), this.values.value[name]))
  }

  // The values of the slide clicks reached so far (`steps`), on top of the scenario.
  setSteps(reachedSteps: Variables[]): void {
    this.reachedSteps = reachedSteps
    if (this.started) this.reset()
  }

  // The scenario's variables over the `variables` prop, then every step reached; "No data" keeps only the variables
  // without a control (e.g. a fixed minimum).
  reset(): void {
    const source = this.source.value
    this.touched.value = false
    this.invalidTexts.value = new Set()
    if (this.showsNoData.value) {
      const controlled = new Set((source?.variablesReadByConditions({}) ?? []).map(variable => variable.name).filter(name => this.hasControl(name)))
      const all: Variables = { ...source?.variablesOf(undefined, this.scenarios.value), ...this.options().variables }
      this.values.value = Object.fromEntries(Object.entries(all).filter(([name]) => !controlled.has(name)))
    } else {
      const scenario = this.scenarios.value.find(candidate => candidate.id === this.scenarioId.value)
      const prefilled = source && this.scenarios.value.length ? source.variablesOf(scenario, this.scenarios.value) : {}
      this.values.value = Object.assign({ ...this.options().variables, ...prefilled }, ...this.reachedSteps)
    }
    this.baseline.value = this.values.value
    this.simulate()
  }

  // The value differs from what the scenario (or the empty start) set.
  isChanged(name: string): boolean {
    return JSON.stringify(this.values.value[name]) !== JSON.stringify(this.baseline.value[name])
  }

  // What the token simulation starts with, or null for the plain click-through ("No data" before a value is set). A
  // scenario starts with its own variables: the run applies its task results at the tasks. Once a value changed the
  // run starts with the values shown, without the scenario, whose task results would overwrite the changed value.
  runData(): TokenRunData | null {
    if (!this.hasData()) return null
    const scenario = this.scenarios.value.find(candidate => candidate.id === this.scenarioId.value)
    if (!scenario || this.touched.value) return { scenarioId: null, variables: this.values.value }
    return { scenarioId: scenario.id, variables: Object.assign({ ...this.options().variables, ...scenario.variables }, ...this.reachedSteps) }
  }

  private hasData(): boolean {
    return Object.keys(this.values.value).length > 0 && !(this.showsNoData.value && !this.touched.value)
  }

  private simulate(): void {
    const hasData = this.hasData()
    let path: SimulatedPath | null = null
    this.markers.forEach((target) => {
      if (!hasData) target.clear()
      else path = target.simulate(this.values.value)
    })
    this.path.value = path
  }

  private hasControl(name: string): boolean {
    const controls = this.options().controls
    if (controls === 'none') return false
    if (controls === 'auto') return true
    return controls.includes(name) || !this.variablesAtStart.has(name)
  }

  private setInvalid(name: string, invalid: boolean): void {
    if (this.invalidTexts.value.has(name) === invalid) return
    const next = new Set(this.invalidTexts.value)
    if (invalid) next.add(name)
    else next.delete(name)
    this.invalidTexts.value = next
  }

  private startFieldOf(name: string): StartField {
    const variable = this.controlled.value.find(candidate => candidate.name === name)
    return { name, type: variable?.type === 'json' ? 'json' : 'auto', usedBy: [] }
  }

  private async loadScenarios(): Promise<void> {
    const { scenariosFilePath, scenario } = this.options()
    if (!scenariosFilePath) return
    try {
      this.rawScenarios = JSON.parse(await this.loader.fetchFile(scenariosFilePath))
      this.scenarios.value = new ScenarioParser().parse(this.rawScenarios)
      this.error.value = null
      this.scenarioId.value = this.initialScenarioId(scenario)
      // Loaded on a later try: the values start from the scenario now.
      if (this.started) this.reset()
    } catch (error) {
      this.error.value = `Failed to load the scenarios: ${error instanceof Error ? error.message : String(error)}`
      throw error
    }
  }

  private initialScenarioId(scenario: string | undefined): string {
    if (scenario === 'none') return NO_DATA
    const firstId = this.scenarios.value[0]?.id ?? NO_DATA
    if (scenario === undefined) return firstId
    if (this.scenarios.value.some(candidate => candidate.id === scenario)) return scenario
    this.error.value = `Unknown scenario "${scenario}", starting from "${firstId}"`
    return firstId
  }
}
