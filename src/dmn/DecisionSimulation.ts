import { type Ref, readonly, ref } from 'vue'
import type {
  DmnSimulation,
  DmnSimulationAvailabilityEvent,
  DmnSimulationConfig,
  DmnSimulationToggleEvent,
  RawValue,
} from '@emaarco/dmn-js-simulation'

// The library's events on the bus of each view's viewer.
const TOGGLED = 'dmnSimulation.toggle'
const AVAILABILITY_CHANGED = 'dmnSimulation.availability'
// dmn-js about to open a view (the view it leaves still holds its values), and done: `views.changed` comes later.
const VIEW_OPENING = 'import.render.start'
const VIEW_OPENED = 'import.render.complete'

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
 * its row into `inputsHost`, an element of this object that the controls move into their island. The values of a
 * view (a table's inputs, a DRD's input data) are remembered by the input's id in the DMN file, so a new dmn-js of the
 * same file (the rebuilt tile, the workspace opening) starts from the values the other one had.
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
  // Called before this place takes a dmn-js (the workspace opening) and once it lets go of it (the workspace's Done).
  private onAttaching: () => void = () => {}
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
  // workspace in the state the tile is in at Open and with its values; on Done the tile takes the values the workspace
  // ended with.
  static pair(startsActive = false): DecisionSimulations {
    const values = new Map<string, RawValue>()
    const tile = new DecisionSimulation(values, startsActive)
    const workspace = new DecisionSimulation(values, false, () => tile.active.value)
    workspace.onAttaching = () => tile.rememberValues()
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

  // A new dmn-js (the rebuilt tile, the workspace opening), imported and on its view, starts from the remembered
  // values: the view it opens on gets them, unless it holds values already. A view opened later keeps its own (a
  // drilled-in table shows the DRD's run, the DRD keeps its values over a drill-down).
  attach(dmnJs: DmnJs): void {
    if (this.dmnJs) this.detach(this.dmnJs)
    this.onAttaching()
    this.dmnJs = dmnJs
    dmnJs.on('views.changed', this.followActiveView)
    dmnJs.on(VIEW_OPENED, this.followActiveView)
    dmnJs.on(VIEW_OPENING, this.rememberValues)
    this.followActiveView()
    this.restoreValues({ overwrite: false })
  }

  // Only the attached dmn-js lets go, with the values of its view: a viewer built in the meantime may already have
  // taken its place.
  detach(dmnJs: DmnJs): void {
    if (this.dmnJs !== dmnJs) return
    this.rememberValues()
    dmnJs.off('views.changed', this.followActiveView)
    dmnJs.off(VIEW_OPENED, this.followActiveView)
    dmnJs.off(VIEW_OPENING, this.rememberValues)
    this.stopFollowingViewer()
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

  // The followed view's values, by input id. As dmn-js is about to open another view, the followed one is still the
  // view it leaves (it follows the new one once that has opened): the DRD left for a table, a table left for another.
  private readonly rememberValues = (): void => {
    for (const [inputId, value] of Object.entries(this.service()?.getValues() ?? {})) this.rememberedValues.set(inputId, value)
  }

  // The followed view takes the remembered values of its inputs (the library ignores the others) and evaluates them;
  // with `overwrite: false` only a view without values (a new dmn-js shows no result without values). Values all empty
  // are values too: a reset in the workspace reaches the tile, whose view then evaluates them.
  private restoreValues({ overwrite }: { overwrite: boolean }): void {
    const service = this.service()
    if (!service || (!overwrite && Object.values(service.getValues()).some(DecisionSimulation.isSet))) return
    service.setValues(Object.fromEntries(this.rememberedValues))
  }

  private service(): DmnSimulation | null {
    return this.viewer?.get('dmnSimulation', false) ?? null
  }

  private eventBus(): EventBus | null {
    return this.viewer?.get('eventBus', false) ?? null
  }

  private static isSet(value: RawValue): boolean {
    return value !== '' && value !== null && value !== undefined
  }
}
