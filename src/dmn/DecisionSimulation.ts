import { type Ref, readonly, ref } from 'vue'
import type {
  DecisionModel,
  DmnInput,
  DmnSimulation,
  DmnSimulationAvailabilityEvent,
  DmnSimulationConfig,
  DmnSimulationToggleEvent,
  RawValue,
  SimulationStore,
} from '@emaarco/dmn-js-simulation'

// The library's events on the bus of each view's viewer.
const TOGGLED = 'dmnSimulation.toggle'
const AVAILABILITY_CHANGED = 'dmnSimulation.availability'

interface EventBus {
  on(event: string, listener: (event: any) => void): void
  off(event: string, listener: (event: any) => void): void
}

// The viewer of one view (the DRD, a decision table): its services.
interface ViewViewer {
  get(name: string, strict?: boolean): any
}

// A dmn-js Viewer or Modeler: one viewer per view, the active one shown.
export interface DmnJs {
  getActiveViewer(): ViewViewer | undefined
  on(event: string, listener: () => void): void
  off(event: string, listener: () => void): void
}

// The simulation of a DMN tile and of its workspace.
export interface DecisionSimulations {
  readonly tile: DecisionSimulation
  readonly workspace: DecisionSimulation
}

/**
 * The DMN simulation of one place, a tile or the workspace, as its Simulate button sees it: the
 * `@emaarco/dmn-js-simulation` modules in the place's dmn-js Viewer or Modeler, which render their own inputs, result
 * and rule highlight. The viewer (or the modeler session) attaches its dmn-js and detaches it when it goes, so the
 * button keeps its state while the viewer behind it is rebuilt (a theme switch, an edited source). The library renders
 * its row into `inputsHost`, an element of this object that the controls move into their island. A decision table's
 * values are remembered by variable, so a new table (the rebuilt tile, the workspace opening the tile's table) starts
 * from the values the other one had. An edit of the table evaluates it again (the library drops the result).
 */
export class DecisionSimulation {
  // The element the library renders into: a decision table's inline form, the DRD's input-data fields.
  readonly inputsHost: HTMLElement
  private readonly isActive: Ref<boolean>
  private readonly isAvailable = ref(false)
  // The simulation is switched on: the inputs show, the result marks the table or the DRD.
  readonly active: Readonly<Ref<boolean>>
  // The open view can be simulated: a decision table, a DRD with a decision and an input data.
  readonly available: Readonly<Ref<boolean>> = readonly(this.isAvailable)
  private dmnJs: DmnJs | null = null
  private viewer: ViewViewer | null = null
  // The model each followed table store had at its last change, and how to stop following it.
  private followedStores = new Map<SimulationStore, { model: DecisionModel | null, unsubscribe: () => void }>()
  // Called once this place lets go of its dmn-js (the workspace's Done).
  private onDetached: () => void = () => {}

  private constructor(
    private readonly rememberedValues: Map<string, RawValue>,
    startsActive: boolean,
    // Whether a new dmn-js starts switched on: by default the state the place is in.
    private readonly startsOn: () => boolean = () => this.isActive.value,
  ) {
    this.inputsHost = document.createElement('div')
    this.inputsHost.className = 'decision-simulation-inputs-host'
    this.isActive = ref(startsActive)
    this.active = readonly(this.isActive)
  }

  // A tile and its workspace, sharing their values. The tile starts on with `startsActive` (`DmnSimulate`), the
  // workspace in the state the tile is in at Open; on Done the tile takes the values the workspace ended with.
  static pair(startsActive = false): DecisionSimulations {
    const values = new Map<string, RawValue>()
    const tile = new DecisionSimulation(values, startsActive)
    const workspace = new DecisionSimulation(values, false, () => tile.active.value)
    workspace.onDetached = () => tile.restoreValues({ overwrite: true })
    return { tile, workspace }
  }

  // The `dmnSimulation` options of a new dmn-js (dmn-js' `common` options reach every view).
  config(): DmnSimulationConfig {
    return {
      active: this.startsOn(),
      container: () => this.inputsHost,
      layout: 'inline',
      evaluateOn: 'input',
      resetButton: 'icon',
      badgeLabel: 'named',
      badgeAlign: 'center',
    }
  }

  // A new dmn-js (the rebuilt tile, the workspace opening) starts from the remembered values: the table it opens on
  // gets them, unless it holds values already. A table drilled into later keeps what a DRD run reflected into it.
  attach(dmnJs: DmnJs): void {
    if (this.dmnJs) this.detach(this.dmnJs)
    this.dmnJs = dmnJs
    dmnJs.on('views.changed', this.followActiveView)
    this.followActiveView()
    this.restoreValues({ overwrite: false })
  }

  // Only the attached dmn-js lets go: a viewer built in the meantime may already have taken its place.
  detach(dmnJs: DmnJs): void {
    if (this.dmnJs !== dmnJs) return
    dmnJs.off('views.changed', this.followActiveView)
    this.stopFollowingViewer()
    for (const { unsubscribe } of this.followedStores.values()) unsubscribe()
    this.followedStores = new Map()
    this.dmnJs = null
    // `available` stays until the next dmn-js says otherwise: a rebuilt tile keeps its Simulate in place.
    this.onDetached()
  }

  // On or off; the state belongs to the dmn-js, not to a view: drilling into a decision keeps it.
  toggle(): void {
    this.service()?.toggle()
  }

  private readonly followActiveView = (): void => {
    const viewer = this.dmnJs?.getActiveViewer() ?? null
    if (viewer !== this.viewer) {
      this.stopFollowingViewer()
      this.viewer = viewer
      const eventBus = this.eventBus()
      eventBus?.on(TOGGLED, this.onToggled)
      eventBus?.on(AVAILABILITY_CHANGED, this.onAvailabilityChanged)
      this.follow(this.tableStore())
    }
    const service = this.service()
    this.isAvailable.value = service?.isAvailable() ?? false
    if (service) this.isActive.value = service.isActive()
  }

  private readonly onToggled = ({ active }: DmnSimulationToggleEvent): void => {
    this.isActive.value = active
  }

  private readonly onAvailabilityChanged = ({ available }: DmnSimulationAvailabilityEvent): void => {
    this.isAvailable.value = available
  }

  private stopFollowingViewer(): void {
    this.eventBus()?.off(TOGGLED, this.onToggled)
    this.eventBus()?.off(AVAILABILITY_CHANGED, this.onAvailabilityChanged)
    this.viewer = null
  }

  // Every value a decision table's store takes (an input, Reset) is remembered by variable.
  private follow(store: SimulationStore | null): void {
    if (!store || this.followedStores.has(store)) return
    const unsubscribe = store.subscribe(() => this.storeChanged(store))
    this.followedStores.set(store, { model: store.getModel(), unsubscribe })
  }

  // dmn-js shows every table in one viewer, so one store: another table's values start blank and are not remembered.
  // The same table edited gets a new model and no result: it is evaluated again, as it would be on an input.
  private storeChanged(store: SimulationStore): void {
    const followed = this.followedStores.get(store)!
    const model = store.getModel()
    const previous = followed.model
    followed.model = model
    if (model !== previous && model?.decisionId !== previous?.decisionId) return
    this.remember(store)
    if (model !== previous && store.getResult() === null && !DecisionSimulation.isUntouched(store)) store.run()
  }

  private remember(store: SimulationStore): void {
    const values = store.getValues()
    store.getModel()?.inputs.forEach((input, index) => this.rememberedValues.set(DecisionSimulation.keyOf(input), values[index] ?? ''))
  }

  // The open table takes the remembered values and shows its result at once; with `overwrite: false` only a table
  // without values and result. Every value is read before the first is set: setting one remembers the store's others.
  private restoreValues({ overwrite }: { overwrite: boolean }): void {
    const store = this.tableStore()
    if (!store?.getModel() || (!overwrite && !DecisionSimulation.isUntouched(store))) return
    const current = store.getValues()
    const restored = store.getModel()!.inputs.map(input => this.rememberedValues.get(DecisionSimulation.keyOf(input)))
    const changes = restored.flatMap((value, index) => value === undefined || value === current[index] ? [] : [{ index, value }])
    if (!changes.length) return
    for (const { index, value } of changes) store.setValue(index, value)
    store.run()
    store.cancelPendingRun()
  }

  private service(): DmnSimulation | null {
    return this.viewer?.get('dmnSimulation', false) ?? null
  }

  private eventBus(): EventBus | null {
    return this.viewer?.get('eventBus', false) ?? null
  }

  // A decision table's view registers the store of its inputs and result; a DRD has none.
  private tableStore(): SimulationStore | null {
    return this.viewer?.get('simulationStore', false) ?? null
  }

  // A table's values are shared by variable: its expression, else its label, else its id.
  private static keyOf(input: DmnInput): string {
    return input.expression || input.label || input.id
  }

  // No value and no result yet: neither the user nor a DRD run (reflected into a drilled-in table) has set one.
  private static isUntouched(store: SimulationStore): boolean {
    return store.getResult() === null && store.getValues().every(value => value === '' || value === null || value === undefined)
  }
}
