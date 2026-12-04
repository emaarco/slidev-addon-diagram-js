import BpmnModeler from 'bpmn-js/lib/Modeler'
import tokenSimulationModeler from 'bpmn-js-token-simulation'
import DataSimulationModule, { PathSimulationModule } from '@emaarco/bpmn-js-data-simulation'
import { DiagramJsSession } from '../shared/lib/DiagramJsSession'
import { DiagramTheme } from '../shared/lib/DiagramTheme'
import type { CanvasOverlay, ModelerContainers, WorkspaceMode } from '../shared/lib/notation'
import { StaticSvgRenderer } from '../shared/lib/StaticSvgRenderer'
import { BpmnDiagramNotation } from './BpmnDiagramNotation'
import type { BpmnScenarioData } from './BpmnScenarioData'
import type { BpmnDataSimulationOptions } from './BpmnTokenSimulationNotation'
import { DiagramPathSimulation } from './DiagramPathSimulation'
import { type Engine, bpmnEngines } from './engines/bpmnEngines'
import { TokenRunStart } from './TokenRunStart'
import { accentScopeColorsModule } from './tokenSimulationViewerModules'
import { bpmnElementName } from './utils/bpmnElementName'
import { BPMN_OUTLINE_GROUP_ORDER, bpmnOutlineGroup } from './utils/bpmnOutlineGroup'

interface BpmnModelerPathOptions {
  // The expression language the conditions are read in.
  engine: Engine
  // The tile's data: Path marks the path for its values and follows every edit.
  data: BpmnScenarioData
}

export interface BpmnModelerOptions {
  engine?: Engine
  tokenSimulation: boolean
  transactionBoundaries: boolean
  pathSimulation?: BpmnModelerPathOptions
  // With tokenSimulation: the token simulation decides the gateways from the tile's data.
  dataSimulation?: BpmnDataSimulationOptions
  maxScale?: number
}

// The token simulation's own switch fires this whenever it turns on or off (its toggle, `T` on the canvas).
const TOKEN_SIMULATION_TOGGLED = 'tokenSimulation.toggleMode'

/**
 * A bpmn-js modeler in the workspace with its modes: Model, Simulate (the token simulation, editing locked while it
 * runs) and Path (the path simulation marks the path the data takes and follows every edit). With the tile's data the
 * modeler names the data pill's variables while it is open, so a condition typed here gets its control at once.
 */
export class BpmnModelerSession extends DiagramJsSession {
  readonly modes: readonly WorkspaceMode[]
  readonly overlay?: CanvasOverlay
  private currentMode: WorkspaceMode = 'model'
  // Set while the session itself switches the token simulation, so its event is not taken for the user's.
  private switchingTokenSimulation = false
  private readonly pathTarget: DiagramPathSimulation | null
  private readonly data: BpmnScenarioData | undefined

  private constructor(
    private readonly modeler: InstanceType<typeof BpmnModeler>,
    private readonly options: BpmnModelerOptions,
  ) {
    const exportSource = async () => (await modeler.saveXML({ format: true })).xml ?? ''
    super(modeler as any, {
      exportSource,
      exportSvg: async () => new StaticSvgRenderer().render(new BpmnDiagramNotation(), await exportSource()),
      groupOf: bpmnOutlineGroup,
      groupOrder: BPMN_OUTLINE_GROUP_ORDER,
      labelOf: bpmnElementName,
      maxScale: options.maxScale,
    })
    this.modes = (['model', options.tokenSimulation && 'simulate', options.pathSimulation && 'path'] as const)
      .filter((mode): mode is WorkspaceMode => !!mode)
    this.data = options.pathSimulation?.data ?? (options.tokenSimulation ? options.dataSimulation?.data : undefined)
    this.pathTarget = this.data ? new DiagramPathSimulation(name => modeler.get(name)) : null
    this.overlay = this.transactionBoundaries()
    this.followTokenSimulation()
    if (options.tokenSimulation && options.dataSimulation) {
      new TokenRunStart(name => modeler.get(name), options.dataSimulation.data, change => this.switchQuietly(change)).install()
    }
    const eventBus = modeler.get('eventBus') as any
    eventBus.on('commandStack.changed', () => this.data?.modelChanged())
  }

  static async open(source: string, containers: ModelerContainers, options: BpmnModelerOptions, theme = new DiagramTheme()): Promise<BpmnModelerSession> {
    // The data simulation keeps the scenarios' task results in its own store; without the file the run has no results.
    if (options.tokenSimulation) await options.dataSimulation?.data.load().catch(() => {})
    const modeler = new BpmnModeler(BpmnModelerSession.modelerConfig(containers, options, theme))
    try {
      await modeler.importXML(source)
    } catch (err) {
      modeler.destroy()
      throw err
    }

    const session = new BpmnModelerSession(modeler, options)
    session.fit()
    if (session.pathTarget) void session.data?.attach(session.pathTarget, 'workspace', false)
    return session
  }

  mode(): WorkspaceMode {
    return this.currentMode
  }

  setMode(mode: WorkspaceMode): void {
    if (!this.modes.includes(mode) || mode === this.currentMode) return
    if (this.currentMode === 'path') this.leavePath()
    this.currentMode = mode
    if (this.options.tokenSimulation) this.switchTokenSimulation(mode === 'simulate')
    if (mode === 'path' && this.pathTarget) this.data?.setMarking(this.pathTarget, true)
  }

  override destroy(): void {
    if (this.pathTarget) this.data?.detach(this.pathTarget)
    super.destroy()
  }

  // The path is no longer marked here.
  private leavePath(): void {
    if (this.currentMode === 'path' && this.pathTarget) this.data?.setMarking(this.pathTarget, false)
  }

  private switchTokenSimulation(active: boolean): void {
    this.switchQuietly(() => {
      if (active) (this.modeler.get('selection') as any).select(null)
      ;(this.modeler.get('toggleMode') as any).toggleMode(active)
    })
  }

  // A switch the session makes itself (or the data simulation restarting a run): the mode stays.
  private switchQuietly(change: () => void): void {
    this.switchingTokenSimulation = true
    try {
      change()
    } finally {
      this.switchingTokenSimulation = false
    }
  }

  // The plugin still switches itself with `T`: the mode follows it.
  private followTokenSimulation(): void {
    if (!this.options.tokenSimulation) return
    const eventBus = this.modeler.get('eventBus') as any
    eventBus.on(TOKEN_SIMULATION_TOGGLED, ({ active }: { active: boolean }) => {
      if (this.switchingTokenSimulation) return
      if (active === (this.currentMode === 'simulate')) return
      this.leavePath()
      this.currentMode = active ? 'simulate' : 'model'
      this.emit('mode')
    })
  }

  // The Camunda 7 transaction boundaries: shown when the window opens, the Boundaries chip hides and shows them.
  private transactionBoundaries(): CanvasOverlay | undefined {
    const { engine, transactionBoundaries } = this.options
    if (!transactionBoundaries) return undefined
    if (!engine || !bpmnEngines[engine].supportsTransactionBoundaries) {
      console.warn('[BpmnModeler] transactionBoundaries requires engine="camunda7"; ignoring.')
      return undefined
    }
    const boundaries = this.modeler.get('transactionBoundaries') as any
    let shown = true
    boundaries.show()
    return {
      label: 'Boundaries',
      isShown: () => shown,
      setShown: (show: boolean) => {
        shown = show
        if (show) boundaries.show()
        else boundaries.hide()
      },
    }
  }

  private static modelerConfig(containers: ModelerContainers, options: BpmnModelerOptions, theme: DiagramTheme): Record<string, unknown> {
    const config: Record<string, unknown> = { container: containers.canvas, bpmnRenderer: theme.rendererColors() }
    const additionalModules: any[] = []

    if (options.engine) {
      const engine = bpmnEngines[options.engine]
      config.moddleExtensions = engine.moddleExtensions
      additionalModules.push(...engine.additionalModules)
    }
    if (containers.propertiesPanel) config.propertiesPanel = { parent: containers.propertiesPanel }
    if (options.tokenSimulation) additionalModules.push(tokenSimulationModeler, accentScopeColorsModule)
    if (options.tokenSimulation && options.dataSimulation) {
      // The data simulation brings the path simulation with it.
      const engine = options.dataSimulation.engine
      additionalModules.push(DataSimulationModule)
      config.dataSimulation = { engine, scenarios: options.dataSimulation.data.scenariosJson }
      config.moddleExtensions = { ...bpmnEngines[engine].moddleExtensions, ...config.moddleExtensions as object }
    }
    if (options.pathSimulation) {
      additionalModules.push(PathSimulationModule)
      config.dataSimulation = { ...config.dataSimulation as object, engine: options.pathSimulation.engine }
    }
    if (additionalModules.length) config.additionalModules = additionalModules

    return config
  }
}
