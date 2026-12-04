import { type WatchStopHandle, watch } from 'vue'
import DmnModeler from 'dmn-js/lib/Modeler'
import { DiagramTheme } from '../shared/lib/DiagramTheme'
import { CanvasHint } from '../shared/lib/CanvasHint'
import type { LocationStep, ModelerContainers, ModelerSession, OutlineEntry, SessionChange, WorkspaceMode } from '../shared/lib/notation'
import { StaticSvgRenderer } from '../shared/lib/StaticSvgRenderer'
import type { DecisionData } from './DecisionData'
import { DrdDiagramNotation } from './DrdDiagramNotation'
import { type Engine, dmnEngines } from './engines/dmnEngines'
import { RuleHighlighter } from './RuleHighlighter'
import { fitActiveDrd } from './utils/fitActiveDrd'

export interface DmnModelerOptions {
  engine?: Engine
  // The tile's simulation data; with it the workspace offers Simulate.
  data?: DecisionData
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
  decisionLogic?: { $type: string, rule?: { id: string }[] }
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
 * drills into a decision (dmn-js' own icon, or the outline); the back arrow returns. With the tile's data, Simulate
 * evaluates the open table on every edit and marks the matched rules.
 */
export class DmnModelerSession implements ModelerSession {
  readonly modes?: readonly WorkspaceMode[]
  private readonly listeners: ((change: SessionChange) => void)[] = []
  private readonly watchedViewers = new WeakSet<object>()
  private leftInset = 0
  private readonly canvasHint = new CanvasHint()
  private readonly ruleHighlighter: RuleHighlighter
  private readonly stopHighlighting: WatchStopHandle | null
  private currentMode: WorkspaceMode = 'model'
  // The rule the outline revealed on the open table.
  private revealedRuleId: string | null = null
  // Only the latest simulation sync counts: an edit may export while the next one starts, Done may close meanwhile.
  private latestSync = 0
  private destroyed = false

  private constructor(
    private readonly modeler: any,
    private readonly container: HTMLElement,
    private readonly importedXml: string,
    private readonly data: DecisionData | undefined,
  ) {
    this.modes = data ? ['model', 'simulate'] : undefined
    this.ruleHighlighter = new RuleHighlighter(container)
    this.stopHighlighting = data
      // dmn-js redraws the rows after an edit: mark them once it has.
      ? watch(() => [data.workspace.run.value, data.workspace.hasValues.value], () => requestAnimationFrame(() => this.highlightRules()))
      : null
    modeler.on('views.changed', () => this.onViewChanged())
    this.watchActiveViewer()
  }

  static async open(source: string, containers: ModelerContainers, options: DmnModelerOptions = {}, theme = new DiagramTheme()): Promise<DmnModelerSession> {
    const modeler = new DmnModeler(DmnModelerSession.modelerConfig(containers, options.engine, theme))
    try {
      await modeler.importXML(source)
      const startView = DmnModelerSession.startView(modeler, options)
      if (startView && startView !== modeler.getActiveView()) await modeler.open(startView)
    } catch (err) {
      modeler.destroy()
      throw err
    }
    fitActiveDrd(modeler)
    return new DmnModelerSession(modeler, containers.canvas, await DmnModelerSession.serialize(modeler), options.data)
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

  setLeftInset(width: number): void {
    if (width === this.leftInset) return
    this.leftInset = width
    this.fit()
  }

  zoom(): number | null {
    return this.drdCanvas()?.zoom() ?? null
  }

  zoomTo(scale: number): void {
    const canvas = this.drdCanvas()
    if (!canvas) return
    const { outer } = canvas.viewbox()
    canvas.zoom(scale, { x: (this.leftInset + outer.width) / 2, y: outer.height / 2 })
  }

  fit(): void {
    if (this.drdCanvas()) fitActiveDrd(this.modeler, this.leftInset)
  }

  mode(): WorkspaceMode {
    return this.currentMode
  }

  setMode(mode: WorkspaceMode): void {
    if (!this.modes?.includes(mode) || mode === this.currentMode) return
    this.currentMode = mode
    void this.syncSimulation(true)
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
    this.latestSync++
    this.destroyed = true
    this.stopHighlighting?.()
    this.data?.workspace.clear()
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

  // Simulate needs a decision table: an open one is simulated over the tile's values. Entering Simulate on the DRD
  // drills into its only one; back on the DRD (the arrow, the outline) it asks to pick one. Model clears the simulation.
  private async syncSimulation(drillsIntoOnlyTable = false): Promise<void> {
    const decisionView = this.data?.workspace
    if (!decisionView) return
    const sync = ++this.latestSync
    const view = this.activeView()
    if (this.currentMode !== 'simulate') {
      decisionView.clear()
      this.ruleHighlighter.clear()
      return
    }
    if (view?.type === 'decisionTable') {
      const xml = await this.exportSource()
      if (sync === this.latestSync) decisionView.open(xml, view.element.id)
      return
    }
    const tables = this.tableViews()
    if (drillsIntoOnlyTable && view?.type === 'drd' && tables.length === 1) return this.openView(tables[0])
    if (!tables.length) return decisionView.cannotSimulate('this diagram has no decision table')
    decisionView.askToPick(
      tables.map(table => ({ id: table.element.id, name: table.element.name || table.element.id })),
      id => void this.reveal(id),
    )
  }

  // The rules the run reports, and the ones it matched but dropped, once an input has a value.
  private highlightRules(): void {
    const view = this.data?.workspace
    const run = view?.run.value
    if (view?.hasValues.value && run && 'result' in run) this.ruleHighlighter.highlight(run.result.reportedRuleIndices, run.result.matchedRuleIndices)
    else this.ruleHighlighter.clear()
  }

  // Simulate on the DRD: a click on a decision's box picks it.
  private drillIntoPickedDecision(id: string | undefined): void {
    if (this.currentMode !== 'simulate' || this.activeView()?.type !== 'drd' || !id) return
    const table = this.tableViews().find(view => view.element.id === id)
    // After dmn-js has handled the click; by then the window may be closed or back in Model.
    if (table) setTimeout(() => { if (!this.destroyed && this.currentMode === 'simulate') void this.openView(table) }, 0)
  }

  // The DRD's canvas; a decision table has none.
  private drdCanvas(): any {
    return this.activeView()?.type === 'drd' ? this.modeler.getActiveViewer()?.get('canvas', false) ?? null : null
  }

  private onViewChanged(): void {
    this.canvasHint.clear()
    this.revealedRuleId = null
    this.watchActiveViewer()
    if (this.activeView()?.type === 'drd') requestAnimationFrame(() => this.fit())
    void this.syncSimulation()
    this.emit('view')
  }

  // Edits, selections and zoom of the active view; every view brings its own viewer, each watched once.
  private watchActiveViewer(): void {
    const viewer = this.modeler.getActiveViewer()
    if (!viewer || this.watchedViewers.has(viewer)) return
    this.watchedViewers.add(viewer)
    const eventBus = viewer.get('eventBus')
    eventBus.on('commandStack.changed', () => {
      this.emit('model')
      if (this.currentMode === 'simulate') void this.syncSimulation()
    })
    eventBus.on('selection.changed', () => this.emit('selection'))
    eventBus.on('element.click', ({ element }: { element?: { id: string } } = {}) => this.drillIntoPickedDecision(element?.id))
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

  private rulesOf(decisionId: string): { id: string }[] {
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

  private static modelerConfig(containers: ModelerContainers, engine: Engine | undefined, theme: DiagramTheme): Record<string, unknown> {
    const drd: Record<string, unknown> = { drdRenderer: theme.rendererColors() }
    const config: Record<string, unknown> = { container: containers.canvas, drd }
    if (!engine) return config

    const engineConfig = dmnEngines[engine]
    drd.additionalModules = engineConfig.drdModules
    if (containers.propertiesPanel) drd.propertiesPanel = { parent: containers.propertiesPanel }
    config.moddleExtensions = engineConfig.moddleExtensions
    return config
  }

  private static async serialize(modeler: any): Promise<string> {
    const { xml } = await modeler.saveXML({ format: true })
    return xml
  }
}
