import DmnModeler from 'dmn-js/lib/Modeler'
import { DiagramTheme } from '../shared/lib/DiagramTheme'
import { CanvasHint } from '../shared/lib/CanvasHint'
import type { LocationStep, ModelerContainers, ModelerSession, OutlineEntry, SessionChange } from '../shared/lib/notation'
import { StaticSvgRenderer } from '../shared/lib/StaticSvgRenderer'
import { DrdDiagramNotation } from './DrdDiagramNotation'
import { type Engine, dmnEngines } from './engines/dmnEngines'
import { fitActiveDrd } from './utils/fitActiveDrd'

export interface DmnModelerOptions {
  engine?: Engine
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

/**
 * A dmn-js modeler in the workspace. dmn-js switches between one viewer per view (the DRD, a decision table, a literal
 * expression), each with its own event bus: the session follows whichever is active.
 */
export class DmnModelerSession implements ModelerSession {
  private readonly listeners: ((change: SessionChange) => void)[] = []
  private readonly watchedViewers = new WeakSet<object>()
  private leftInset = 0
  private readonly canvasHint = new CanvasHint()

  private constructor(
    private readonly modeler: any,
    private readonly importedXml: string,
  ) {
    modeler.on('views.changed', () => this.onViewChanged())
    this.watchActiveViewer()
  }

  static async open(source: string, containers: ModelerContainers, options: DmnModelerOptions = {}, theme = new DiagramTheme()): Promise<DmnModelerSession> {
    const modeler = new DmnModeler(DmnModelerSession.modelerConfig(containers, options.engine, theme))
    try {
      await modeler.importXML(source)
      const table = options.opensTable ? DmnModelerSession.tableView(modeler, options.decisionId) : undefined
      if (table && table !== modeler.getActiveView()) await modeler.open(table)
    } catch (err) {
      modeler.destroy()
      throw err
    }
    fitActiveDrd(modeler)
    return new DmnModelerSession(modeler, await DmnModelerSession.serialize(modeler))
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

  // The elements of the requirement diagram by kind, decisions first, each kind in the order of the file.
  outline(): OutlineEntry[] {
    const elements: DrgElement[] = this.modeler.getDefinitions()?.drgElement ?? []
    const order = Object.keys(OUTLINE_GROUPS)
    return elements
      .filter(element => OUTLINE_GROUPS[element.$type])
      .sort((a, b) => order.indexOf(a.$type) - order.indexOf(b.$type))
      .map(element => ({ id: element.id, label: element.name || element.id, group: OUTLINE_GROUPS[element.$type] }))
  }

  // On the DRD: selects the element and scrolls to it. On a table: a decision with a view of its own opens it, anything
  // else is shown on the DRD. An element the DRD does not draw (a file without DMNDI) opens its own view.
  async reveal(id: string): Promise<void> {
    const views: DmnView[] = this.modeler.getViews()
    const ownView = views.find(view => view.type !== 'drd' && view.element.id === id)
    const drd = views.find(view => view.type === 'drd')
    if (this.activeView()?.type !== 'drd' && ownView) return this.openView(ownView)
    if (drd && drd !== this.activeView()) {
      await this.modeler.open(drd)
      // The DRD refits a frame after it opens (onViewChanged): scroll after that.
      await new Promise(resolve => requestAnimationFrame(resolve))
    }
    const viewer = this.modeler.getActiveViewer()
    const element = this.drdCanvas() ? viewer.get('elementRegistry').get(id) : undefined
    if (!element) return ownView ? this.openView(ownView) : undefined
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

  // The definitions' name on the DRD, then the selected element; a decision's name on its table.
  location(): LocationStep[] {
    const view = this.activeView()
    if (!view) return []
    if (view.type !== 'drd') return [{ id: view.element.id, label: view.element.name || view.element.id }]
    const definitions = this.modeler.getDefinitions?.()
    const steps: LocationStep[] = definitions?.name ? [{ id: definitions.id, label: definitions.name }] : []
    const selected = this.modeler.getActiveViewer()?.get('selection').get()[0]
    if (!selected || selected.type === 'label') return steps
    return [...steps, { id: selected.id, label: selected.businessObject?.name || selected.id }]
  }

  // The selection on the DRD, the decision of an open table.
  currentId(): string | null {
    const view = this.activeView()
    if (!view) return null
    if (view.type !== 'drd') return view.element.id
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

  resized(): void {
    this.modeler.getActiveViewer?.()?.get?.('canvas', false)?.resized()
  }

  destroy(): void {
    this.modeler.destroy()
  }

  private async openView(view: DmnView): Promise<void> {
    if (view !== this.activeView()) await this.modeler.open(view)
  }

  // The DRD's canvas; a decision table has none.
  private drdCanvas(): any {
    return this.activeView()?.type === 'drd' ? this.modeler.getActiveViewer()?.get('canvas', false) ?? null : null
  }

  private onViewChanged(): void {
    this.canvasHint.clear()
    this.watchActiveViewer()
    if (this.activeView()?.type === 'drd') requestAnimationFrame(() => this.fit())
    this.emit('view')
  }

  // Edits, selections and zoom of the active view; every view brings its own viewer, each watched once.
  private watchActiveViewer(): void {
    const viewer = this.modeler.getActiveViewer()
    if (!viewer || this.watchedViewers.has(viewer)) return
    this.watchedViewers.add(viewer)
    const eventBus = viewer.get('eventBus')
    eventBus.on('commandStack.changed', () => this.emit('model'))
    eventBus.on('selection.changed', () => this.emit('selection'))
    eventBus.on('canvas.viewbox.changed', () => this.emit('zoom'))
  }

  private activeView(): DmnView | undefined {
    return this.modeler.getActiveView()
  }

  private emit(change: SessionChange): void {
    this.listeners.forEach(listener => listener(change))
  }

  private static tableView(modeler: any, decisionId?: string): DmnView | undefined {
    return (modeler.getViews() as DmnView[])
      .find(view => view.type === 'decisionTable' && (!decisionId || view.element.id === decisionId))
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
