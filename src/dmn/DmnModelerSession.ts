import DmnModeler from 'dmn-js/lib/Modeler'
import DmnSimulationModule from '@emaarco/dmn-js-simulation'
import { DiagramTheme } from '../shared/lib/DiagramTheme'
import { CanvasHint } from '../shared/lib/CanvasHint'
import type { LocationStep, ModelerContainers, ModelerSession, OutlineEntry, SessionChange } from '../shared/lib/notation'
import { StaticSvgRenderer } from '../shared/lib/StaticSvgRenderer'
import type { DecisionSimulation, DecisionSimulations } from './DecisionSimulation'
import { DecisionTableStage } from './DecisionTableStage'
import { DrdDiagramNotation } from './DrdDiagramNotation'
import { type Engine, dmnEngines } from './engines/dmnEngines'
import { fitActiveDrd } from './utils/fitActiveDrd'

export interface DmnModelerOptions {
  engine?: Engine
  // The simulations of the tile and of the workspace (@emaarco/dmn-js-simulation): Simulate in the bottom-left row, on
  // the DRD and the tables.
  simulations?: DecisionSimulations
  // The workspace opens on a decision table (the one a DmnTable shows): `decisionId`, else the first one.
  opensTable?: boolean
  decisionId?: string
}

interface DmnView {
  type: 'drd' | 'decisionTable' | 'literalExpression' | string
  element: { id: string, name?: string }
}

interface DrgElement {
  id: string
  name?: string
  $type: string
  decisionLogic?: { $type: string, rule?: DecisionRule[] }
}

interface DecisionRule {
  id: string
  // The rule's annotation.
  description?: string
}

// The DRD's font size in an export, as `DmnDrd` draws it by default.
const EXPORT_FONT_SIZE = '12px'
// The room `reveal` keeps around an element it scrolls to, on top of the islands on the left.
const REVEAL_PADDING = 80
const OUTLINE_GROUPS: Record<string, string> = {
  'dmn:Decision': 'Decisions',
  'dmn:InputData': 'Input data',
  'dmn:KnowledgeSource': 'Knowledge sources',
  'dmn:BusinessKnowledgeModel': 'Business knowledge models',
}
// The outline's group for the rules of the open decision table.
const RULES_GROUP = 'Rules'

/**
 * A dmn-js modeler in the workspace. dmn-js switches between one viewer per view (the DRD, a decision table, a literal
 * expression), each with its own event bus: the session follows whichever is active. A file opens on its DRD and
 * drills into a decision (dmn-js' own icon, or the outline); the back arrow returns. With a simulation the DRD and the
 * tables carry @emaarco/dmn-js-simulation: Simulate switches it on over Model (no mode of its own), on for the whole
 * modeler, so drilling into a decision keeps it and the table shows the DRD run's rows.
 */
export class DmnModelerSession implements ModelerSession {
  private readonly listeners: ((change: SessionChange) => void)[] = []
  private readonly watchedViewers = new WeakSet<object>()
  private leftInset = 0
  private readonly canvasHint = new CanvasHint()
  // The rule the outline revealed on the open table.
  private revealedRuleId: string | null = null
  // A decision table at its native size over the canvas width; the zoom panel scales its font.
  private readonly tableStage: DecisionTableStage

  private constructor(
    private readonly modeler: any,
    private readonly container: HTMLElement,
    private readonly importedXml: string,
    private readonly simulation: DecisionSimulation | undefined,
  ) {
    this.tableStage = new DecisionTableStage(container)
    modeler.on('views.changed', () => this.onViewChanged())
    this.watchActiveViewer()
    this.markAnnotations()
    simulation?.attach(modeler)
  }

  static async open(source: string, containers: ModelerContainers, options: DmnModelerOptions = {}, theme = new DiagramTheme()): Promise<DmnModelerSession> {
    const modeler = new DmnModeler(DmnModelerSession.modelerConfig(containers, options, theme))
    try {
      await modeler.importXML(source)
      const startView = DmnModelerSession.startView(modeler, options)
      if (startView && startView !== modeler.getActiveView()) await modeler.open(startView)
    } catch (err) {
      modeler.destroy()
      throw err
    }
    fitActiveDrd(modeler)
    return new DmnModelerSession(modeler, containers.canvas, await DmnModelerSession.serialize(modeler), options.simulations?.workspace)
  }

  async exportChanges(): Promise<string | null> {
    const xml = await this.exportSource()
    return xml === this.importedXml ? null : xml
  }

  exportSource(): Promise<string> {
    return DmnModelerSession.serialize(this.modeler)
  }

  // The DRD as `DmnDrd` draws it, in light; a decision table has no image.
  async exportSvg(): Promise<string | null> {
    if (this.activeView()?.type !== 'drd') return null
    return new StaticSvgRenderer().render(new DrdDiagramNotation(EXPORT_FONT_SIZE), await this.exportSource())
  }

  // On an open table its rules first, then the elements of the requirement diagram by kind, decisions first, each
  // kind in the order of the file.
  outline(): OutlineEntry[] {
    const elements: DrgElement[] = this.modeler.getDefinitions()?.drgElement ?? []
    const order = Object.keys(OUTLINE_GROUPS)
    const drgEntries = elements
      .filter(element => OUTLINE_GROUPS[element.$type])
      .sort((a, b) => order.indexOf(a.$type) - order.indexOf(b.$type))
      .map(element => ({ id: element.id, label: element.name || element.id, group: OUTLINE_GROUPS[element.$type] }))
    const view = this.activeView()
    const rules = view?.type === 'decisionTable' ? this.rulesOf(view.element.id) : []
    return [...rules.map((rule, index) => ({ id: rule.id, label: `Rule ${index + 1}`, group: RULES_GROUP })), ...drgEntries]
  }

  // A decision with a view of its own opens it (drill-down); a rule opens its table and scrolls to it. Anything else
  // is selected on the DRD and scrolled to.
  async reveal(id: string): Promise<void> {
    const views: DmnView[] = this.modeler.getViews()
    const ruleTable = this.decisions().find(decision => decision.decisionLogic?.rule?.some(rule => rule.id === id))
    if (ruleTable) return this.revealRule(id, ruleTable.id)
    const ownView = views.find(view => view.type !== 'drd' && view.element.id === id)
    const drd = views.find(view => view.type === 'drd')
    if (ownView) return this.openView(ownView)
    if (drd && drd !== this.activeView()) {
      await this.modeler.open(drd)
      // The DRD refits a frame after it opens (onViewChanged): scroll after that.
      await new Promise(resolve => requestAnimationFrame(resolve))
    }
    const viewer = this.modeler.getActiveViewer()
    const element = this.drdCanvas() ? viewer.get('elementRegistry').get(id) : undefined
    if (!element) return
    viewer.get('selection').select(element)
    viewer.get('canvas').scrollToElement(element, {
      top: REVEAL_PADDING,
      bottom: REVEAL_PADDING,
      left: this.leftInset + REVEAL_PADDING,
      right: REVEAL_PADDING,
    })
  }

  // Only the DRD draws its elements; a table has nothing to ring.
  hint(id: string | null): void {
    if (this.drdCanvas()) this.canvasHint.show(this.modeler.getActiveViewer().get('elementRegistry'), id)
    else this.canvasHint.clear()
  }

  // The definitions' name on the DRD, then the selected element; a decision's name on its table, then the rule the
  // outline revealed.
  location(): LocationStep[] {
    const view = this.activeView()
    if (!view) return []
    if (view.type !== 'drd') {
      const steps: LocationStep[] = [{ id: view.element.id, label: view.element.name || view.element.id }]
      const ruleIndex = this.rulesOf(view.element.id).findIndex(rule => rule.id === this.revealedRuleId)
      return ruleIndex < 0 ? steps : [...steps, { id: this.revealedRuleId!, label: `Rule ${ruleIndex + 1}` }]
    }
    const definitions = this.modeler.getDefinitions?.()
    const steps: LocationStep[] = definitions?.name ? [{ id: definitions.id, label: definitions.name }] : []
    const selected = this.modeler.getActiveViewer()?.get('selection').get()[0]
    if (!selected || selected.type === 'label') return steps
    return [...steps, { id: selected.id, label: selected.businessObject?.name || selected.id }]
  }

  // The selection on the DRD, the revealed rule or else the decision of an open table.
  currentId(): string | null {
    const view = this.activeView()
    if (!view) return null
    if (view.type !== 'drd') return this.revealedRuleId ?? view.element.id
    return this.modeler.getActiveViewer()?.get('selection').get()[0]?.id ?? null
  }

  onChange(listener: (change: SessionChange) => void): void {
    this.listeners.push(listener)
  }

  // The DRD refits; a table keeps its zoom (its padding follows the islands, decisionTable.css).
  setLeftInset(width: number): void {
    if (width === this.leftInset) return
    this.leftInset = width
    if (this.drdCanvas()) fitActiveDrd(this.modeler, this.leftInset)
  }

  // The DRD's zoom, or the open table's; a literal expression has none.
  zoom(): number | null {
    if (this.activeView()?.type === 'decisionTable') return this.tableStage.currentZoom()
    return this.drdCanvas()?.zoom() ?? null
  }

  zoomTo(scale: number): void {
    if (this.activeView()?.type === 'decisionTable') {
      this.tableStage.zoomTo(scale)
      return this.emit('zoom')
    }
    const canvas = this.drdCanvas()
    if (!canvas) return
    const { outer } = canvas.viewbox()
    canvas.zoom(scale, { x: (this.leftInset + outer.width) / 2, y: outer.height / 2 })
  }

  // The DRD into the free canvas; a table back to its native size (100 %).
  fit(): void {
    if (this.drdCanvas()) fitActiveDrd(this.modeler, this.leftInset)
    else if (this.activeView()?.type === 'decisionTable') this.zoomTo(1)
  }

  // Back to the DRD from a decision, when the file draws one.
  canGoBack(): boolean {
    return this.activeView()?.type !== 'drd' && !!this.drdView()
  }

  // The DRD opens with the decision it came from selected.
  async goBack(): Promise<void> {
    const from = this.activeView()?.element.id
    const drd = this.drdView()
    if (!drd || drd === this.activeView()) return
    await this.modeler.open(drd)
    const viewer = this.modeler.getActiveViewer()
    const element = from ? viewer?.get('elementRegistry').get(from) : undefined
    if (element) viewer.get('selection').select(element)
  }

  resized(): void {
    this.modeler.getActiveViewer?.()?.get?.('canvas', false)?.resized()
  }

  destroy(): void {
    this.simulation?.detach(this.modeler)
    this.modeler.destroy()
  }

  private async openView(view: DmnView): Promise<void> {
    if (view !== this.activeView()) await this.modeler.open(view)
  }

  private async revealRule(ruleId: string, decisionId: string): Promise<void> {
    const table = this.tableViews().find(view => view.element.id === decisionId)
    if (table) await this.openView(table)
    this.revealedRuleId = ruleId
    this.emit('selection')
    requestAnimationFrame(() => {
      const cell = this.container.querySelector(`[data-row-id="${CSS.escape(ruleId)}"]`)
      cell?.closest('tr')?.scrollIntoView?.({ block: 'center' })
    })
  }

  // The DRD's canvas; a decision table has none.
  private drdCanvas(): any {
    return this.activeView()?.type === 'drd' ? this.modeler.getActiveViewer()?.get('canvas', false) ?? null : null
  }

  private onViewChanged(): void {
    this.canvasHint.clear()
    this.revealedRuleId = null
    this.watchActiveViewer()
    this.markAnnotations()
    if (this.activeView()?.type === 'drd') requestAnimationFrame(() => this.fit())
    this.emit('view')
  }

  // The open table's annotations column stays narrow until a rule has an annotation.
  private markAnnotations(): void {
    const view = this.activeView()
    if (view?.type === 'decisionTable') this.tableStage.markAnnotations(this.rulesOf(view.element.id))
  }

  // Edits, selections and zoom of the active view; every view brings its own viewer, each watched once.
  private watchActiveViewer(): void {
    const viewer = this.modeler.getActiveViewer()
    if (!viewer || this.watchedViewers.has(viewer)) return
    this.watchedViewers.add(viewer)
    const eventBus = viewer.get('eventBus')
    eventBus.on('commandStack.changed', () => {
      this.markAnnotations()
      this.emit('model')
    })
    eventBus.on('selection.changed', () => this.emit('selection'))
    eventBus.on('canvas.viewbox.changed', () => this.emit('zoom'))
  }

  private activeView(): DmnView | undefined {
    return this.modeler.getActiveView()
  }

  private emit(change: SessionChange): void {
    this.listeners.forEach(listener => listener(change))
  }

  // The requirement diagram, when the file draws one.
  private drdView(): DmnView | undefined {
    return DmnModelerSession.hasDiagram(this.modeler) ? (this.modeler.getViews() as DmnView[]).find(view => view.type === 'drd') : undefined
  }

  private tableViews(): DmnView[] {
    return (this.modeler.getViews() as DmnView[]).filter(view => view.type === 'decisionTable')
  }

  private decisions(): DrgElement[] {
    return (this.modeler.getDefinitions()?.drgElement ?? []).filter((element: DrgElement) => element.$type === 'dmn:Decision')
  }

  private rulesOf(decisionId: string): DecisionRule[] {
    return this.decisions().find(decision => decision.id === decisionId)?.decisionLogic?.rule ?? []
  }

  // The tile's table with `opensTable` (`decisionId`, else the first); else the DRD, or the first table of a file
  // without DMNDI (the hit-policy demos), which has no diagram to show.
  private static startView(modeler: any, options: DmnModelerOptions): DmnView | undefined {
    const views: DmnView[] = modeler.getViews()
    const firstTable = (decisionId?: string) => views.find(view => view.type === 'decisionTable' && (!decisionId || view.element.id === decisionId))
    if (options.opensTable) return firstTable(options.decisionId)
    return DmnModelerSession.hasDiagram(modeler) ? views.find(view => view.type === 'drd') : firstTable()
  }

  private static hasDiagram(modeler: any): boolean {
    return !!modeler.getDefinitions()?.dmnDI
  }

  // The simulation's options go into dmn-js' `common`, which reaches every view; its modules into each view's.
  private static modelerConfig(containers: ModelerContainers, { engine, simulations }: DmnModelerOptions, theme: DiagramTheme): Record<string, unknown> {
    const simulation = simulations?.workspace
    const engineConfig = engine ? dmnEngines[engine] : null
    const drdModules = [...engineConfig?.drdModules ?? [], ...simulation ? [DmnSimulationModule.decisionRequirementsDiagram] : []]
    const drd: Record<string, unknown> = { drdRenderer: theme.rendererColors() }
    if (drdModules.length) drd.additionalModules = drdModules
    const config: Record<string, unknown> = { container: containers.canvas, drd }
    if (simulation) {
      config.common = { dmnSimulation: simulation.config() }
      config.decisionTable = { additionalModules: [DmnSimulationModule.decisionTable] }
    }
    if (!engineConfig) return config

    if (containers.propertiesPanel) drd.propertiesPanel = { parent: containers.propertiesPanel }
    config.moddleExtensions = engineConfig.moddleExtensions
    return config
  }

  private static async serialize(modeler: any): Promise<string> {
    const { xml } = await modeler.saveXML({ format: true })
    return xml
  }
}
