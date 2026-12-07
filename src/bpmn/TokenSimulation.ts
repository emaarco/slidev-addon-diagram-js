import { type Ref, readonly, ref, shallowRef } from 'vue'
import { DataVariablesPanel } from './DataVariablesPanel'
import { optionalService } from './utils/optionalService'

type ServiceLookup = (name: string) => unknown

export type TrailStepKind = 'event' | 'gateway' | 'activity'

// The panel docked right in the view: one at a time.
export type SimulationPanel = 'log' | 'variables'

// One step of the run, as the log lists it: an element a token entered, in the colour of its process instance.
export interface TrailStep {
  // The step's number in the run, counting on past the steps a long run drops.
  readonly number: number
  readonly name: string
  readonly kind: TrailStepKind
  readonly color: string | null
}

interface SimulationScope {
  readonly parent?: SimulationScope | null
  readonly element?: { readonly type?: string }
  readonly running?: boolean
  readonly colors?: { readonly primary?: string }
}

interface DiagramElement {
  readonly id: string
  readonly type: string
  readonly x?: number
  readonly parent?: DiagramElement | null
  readonly incoming?: readonly { readonly source?: { readonly type?: string } }[]
  readonly businessObject?: { readonly name?: unknown; readonly eventDefinitions?: readonly unknown[] }
}

interface TraceEvent {
  readonly action: string
  readonly element?: DiagramElement
  readonly scope?: SimulationScope
}

interface StartPad {
  readonly action?: (contexts: unknown[] | null) => void
  readonly contexts?: () => { scope: unknown }[]
}

interface EventBus {
  on(events: string | string[], listener: (event: any) => void): void
  off(events: string | string[], listener: (event: any) => void): void
}

interface Keyboard {
  addListener(priority: number, listener: (event: { keyEvent: KeyboardEvent }) => boolean | void): void
  removeListener(listener: (event: { keyEvent: KeyboardEvent }) => boolean | void): void
}

interface ContextPads {
  getHandlers(element: DiagramElement): { createContextPads(element: DiagramElement): StartPad | StartPad[] | undefined }[]
}

const TOGGLED = 'tokenSimulation.toggleMode'
const PLAYED = 'tokenSimulation.playSimulation'
const PAUSED = 'tokenSimulation.pauseSimulation'
const RESET = 'tokenSimulation.resetSimulation'
const SPEED_CHANGED = 'tokenSimulation.animationSpeedChanged'
const SCOPE_CREATED = 'tokenSimulation.simulator.createScope'
const SCOPE_DESTROYED = 'tokenSimulation.simulator.destroyScope'
const TRACED = 'tokenSimulation.simulator.trace'
// The data pill switches the data simulation on and off.
const DATA_TOGGLED = 'dataSimulation.toggle'
// Before the plugin's own keys (10000): `L` opens the addon's log, not the plugin's hidden one.
const KEYS_PRIORITY = 10001

const SPEEDS = [0.5, 1, 2] as const
// The trail lists what a token enters, not how it gets there.
const NOT_A_STEP = /^bpmn:(SequenceFlow|MessageFlow|Process|Participant)$/
// A long or looping run keeps the newest steps.
const TRAIL_LIMIT = 500
// Where a process starts: a start event of a process or a pool, not one of a sub-process.
const PROCESS_LEVEL = /^bpmn:(Process|Participant)$/

/**
 * The token simulation of one place, a tile or the workspace, as its controls see it. The component creates one per
 * place; the viewer (or the modeler session) attaches the plugin it runs and detaches it when it goes, so the controls
 * keep their state object while the viewer behind it is rebuilt (a theme switch, an edited source). The state follows
 * the plugin's events, so its own keys (`T`, space, `R` in the workspace) show here too; `L` toggles the log.
 * With the data simulation the run also has its Variables panel, which shares the log's place: one panel at a time.
 */
export class TokenSimulation {
  private readonly isActive = ref(false)
  private readonly isRunning = ref(false)
  private readonly isPaused = ref(false)
  private readonly currentSpeed = ref<number>(1)
  private readonly hasRun = ref(false)
  private readonly steps = shallowRef<readonly TrailStep[]>([])
  private service: ServiceLookup | null = null
  private instances: SimulationScope[] = []
  private stepCount = 0
  private listeners: [string, (event: any) => void][] = []
  private readonly openPanel = ref<SimulationPanel | null>(null)
  private readonly variablesAvailable = ref(false)
  private variables: DataVariablesPanel | null = null
  private keyboard: Keyboard | null = null

  // The simulation is switched on: the controls show, editing is locked.
  readonly active: Readonly<Ref<boolean>> = readonly(this.isActive)
  // A process instance is still under way.
  readonly running: Readonly<Ref<boolean>> = readonly(this.isRunning)
  readonly paused: Readonly<Ref<boolean>> = readonly(this.isPaused)
  readonly speed: Readonly<Ref<number>> = readonly(this.currentSpeed)
  // An instance was started since the last reset: Reset has something to clear.
  readonly canReset: Readonly<Ref<boolean>> = readonly(this.hasRun)
  readonly trail: Readonly<Ref<readonly TrailStep[]>> = this.steps
  // The open panel. It stays while the plugin switches itself off and on (a data simulation restarting, `T`).
  readonly panel: Readonly<Ref<SimulationPanel | null>> = readonly(this.openPanel)
  // The data simulation runs with data: its Variables panel can open.
  readonly hasVariables: Readonly<Ref<boolean>> = readonly(this.variablesAvailable)

  attach(service: ServiceLookup): void {
    if (this.service) this.detach(this.service)
    this.service = service
    this.clearRun()
    this.isActive.value = false
    this.currentSpeed.value = (service('animation') as { getAnimationSpeed(): number }).getAnimationSpeed()
    this.variables = DataVariablesPanel.find(service)
    this.updateVariables()
    this.listen(TOGGLED, ({ active }: { active: boolean }) => {
      this.isActive.value = active
      this.clearRun()
      // The package hides its panel on every switch; listening after it, this shows it again.
      if (active) this.variables?.keepShown()
    })
    this.listen(DATA_TOGGLED, () => this.updateVariables())
    this.listen(RESET, () => this.clearRun())
    this.listen(PLAYED, () => { this.isPaused.value = false })
    this.listen(PAUSED, () => { this.isPaused.value = true })
    this.listen(SPEED_CHANGED, ({ speed }: { speed: number }) => { this.currentSpeed.value = speed })
    this.listen(SCOPE_CREATED, ({ scope }: { scope: SimulationScope }) => this.scopeCreated(scope))
    this.listen(SCOPE_DESTROYED, () => this.updateRunning())
    this.listen(TRACED, (event: TraceEvent) => {
      this.updateRunning()
      this.traced(event)
    })
    // The workspace's modeler takes keys; a tile's viewer has no keyboard.
    this.keyboard = optionalService(service, 'keyboard') as Keyboard | null
    this.keyboard?.addListener(KEYS_PRIORITY, this.onKey)
  }

  // Only the attached plugin lets go: a viewer built in the meantime may already have taken its place.
  detach(service: ServiceLookup): void {
    if (this.service !== service) return
    const eventBus = service('eventBus') as EventBus
    for (const [event, listener] of this.listeners) eventBus.off(event, listener)
    this.listeners = []
    this.keyboard?.removeListener(this.onKey)
    this.keyboard = null
    this.variables?.hide()
    this.variables = null
    this.variablesAvailable.value = false
    this.openPanel.value = null
    this.service = null
    this.isActive.value = false
    this.clearRun()
  }

  // Switches the simulation on or off; off, the plugin resets the run and the panel closes (Stop).
  toggle(): void {
    if (this.isActive.value) this.openPanel.value = null
    ;(this.service?.('toggleMode') as { toggleMode(active: boolean): void } | undefined)?.toggleMode(!this.isActive.value)
  }

  // ▶ without a run starts one at the start event, with the run it pauses and resumes.
  playPause(): void {
    if (!this.service) return
    if (this.isRunning.value) (this.service('pauseSimulation') as { toggle(): void }).toggle()
    else this.start()
  }

  reset(): void {
    (this.service?.('resetSimulation') as { resetSimulation(): void } | undefined)?.resetSimulation()
  }

  // ½× → 1× → 2× → ½×.
  cycleSpeed(): void {
    const index = SPEEDS.indexOf(this.currentSpeed.value as typeof SPEEDS[number])
    const next = SPEEDS[(index + 1) % SPEEDS.length]
    ;(this.service?.('animation') as { setAnimationSpeed(speed: number): void } | undefined)?.setAnimationSpeed(next)
  }

  // Opens the panel, or closes it when it is the open one; the other one closes.
  togglePanel(panel: SimulationPanel): void {
    if (panel === 'variables' && !this.variablesAvailable.value) return
    this.openPanel.value = this.openPanel.value === panel ? null : panel
  }

  closePanel(): void {
    this.openPanel.value = null
  }

  // The panel's box shows the data simulation's Variables panel while it is mounted.
  showVariablesIn(container: HTMLElement): void {
    this.variables?.showIn(container)
  }

  hideVariables(): void {
    this.variables?.hide()
  }

  // Runs what the plugin's ▶ on the start event runs, so a data simulation's start (scenario, start variables) applies.
  // The process's leftmost plain start event first; a start event with a trigger (message, timer) after it. The plugin
  // offers a start only while it is on: it subscribes the start events when it switches on.
  private start(): void {
    if (!this.isActive.value) this.toggle()
    const contextPads = this.service!('contextPads') as ContextPads
    const scopeFilter = this.service!('scopeFilter') as { isShown(scope: unknown): boolean }
    for (const startEvent of this.startEvents()) {
      for (const handler of contextPads.getHandlers(startEvent)) {
        for (const pad of [handler.createContextPads(startEvent) ?? []].flat()) {
          if (!pad?.action || !pad.contexts) continue
          const contexts = pad.contexts().filter(context => scopeFilter.isShown(context.scope))
          if (!contexts.length) continue
          pad.action(contexts)
          return
        }
      }
    }
  }

  private startEvents(): DiagramElement[] {
    const registry = this.service!('elementRegistry') as { filter(test: (element: DiagramElement) => boolean): DiagramElement[] }
    const isPlain = (element: DiagramElement) => !element.businessObject?.eventDefinitions?.length
    return registry
      .filter(element => element.type === 'bpmn:StartEvent' && PROCESS_LEVEL.test(element.parent?.type ?? ''))
      .sort((first, second) => Number(isPlain(second)) - Number(isPlain(first)) || (first.x ?? 0) - (second.x ?? 0))
  }

  private updateVariables(): void {
    this.variablesAvailable.value = !!this.variables?.isEnabled()
    if (!this.variablesAvailable.value && this.openPanel.value === 'variables') this.openPanel.value = null
  }

  // `L` toggles the log while the simulation is on. The plugin would take it with any modifier for its hidden log, so
  // ⌘L / Ctrl+L end here too, doing nothing.
  private readonly onKey = ({ keyEvent }: { keyEvent: KeyboardEvent }): boolean | void => {
    if (!this.isActive.value || (keyEvent.key !== 'l' && keyEvent.key !== 'L')) return
    if (!keyEvent.metaKey && !keyEvent.ctrlKey && !keyEvent.altKey) this.togglePanel('log')
    return true
  }

  private listen(event: string, listener: (event: any) => void): void {
    (this.service!('eventBus') as EventBus).on(event, listener)
    this.listeners.push([event, listener])
  }

  // A scope without a parent is a process instance (a message flow's scope is none). It runs from its first step on.
  private scopeCreated(scope: SimulationScope): void {
    if (scope.parent || scope.element?.type === 'bpmn:MessageFlow') return
    this.instances.push(scope)
    this.hasRun.value = true
    this.isRunning.value = true
  }

  // Completed, canceled or waiting for compensation: an instance that no longer runs.
  private updateRunning(): void {
    if (this.instances.length) this.isRunning.value = this.instances.some(instance => instance.running)
  }

  private traced({ action, element, scope }: TraceEvent): void {
    if (!element || !TokenSimulation.isStep(action, element)) return
    const step = { number: ++this.stepCount, name: TokenSimulation.nameOf(element), kind: TokenSimulation.kindOf(element.type), color: TokenSimulation.colorOf(scope) }
    this.steps.value = [...this.steps.value.slice(1 - TRAIL_LIMIT), step]
  }

  // A token enters most elements; a start event, a boundary event and an event an event-based gateway waits for are
  // signalled instead.
  private static isStep(action: string, element: DiagramElement): boolean {
    if (NOT_A_STEP.test(element.type)) return false
    if (action === 'enter') return true
    if (action !== 'signal') return false
    return element.type === 'bpmn:StartEvent'
      || element.type === 'bpmn:BoundaryEvent'
      || !!element.incoming?.some(flow => flow.source?.type === 'bpmn:EventBasedGateway')
  }

  private clearRun(): void {
    this.instances = []
    this.isRunning.value = false
    this.isPaused.value = false
    this.hasRun.value = false
    this.stepCount = 0
    this.steps.value = []
  }

  private static nameOf(element: DiagramElement): string {
    const name = element.businessObject?.name
    if (typeof name === 'string' && name.trim()) return name
    // An unnamed element by its type: bpmn:ExclusiveGateway reads "Exclusive gateway".
    const words = element.type.replace(/^bpmn:/, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
    return words.charAt(0).toUpperCase() + words.slice(1)
  }

  private static kindOf(type: string): TrailStepKind {
    if (type.endsWith('Event')) return 'event'
    if (type.endsWith('Gateway')) return 'gateway'
    return 'activity'
  }

  // The colour AccentScopeColors gave the instance; a child scope may carry it or leave it to its parent.
  private static colorOf(scope: SimulationScope | undefined): string | null {
    for (let current = scope; current; current = current.parent ?? undefined) {
      if (current.colors?.primary) return current.colors.primary
    }
    return null
  }
}
