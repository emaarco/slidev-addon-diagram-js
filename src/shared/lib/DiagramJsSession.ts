import { Bounds } from './Bounds'
import { CanvasHint } from './CanvasHint'
import type { LocationStep, ModelerSession, OutlineEntry, SessionChange } from './notation'
import { fitDiagram } from './utils/fitDiagram'
import { ViewboxAnimation } from './ViewboxAnimation'

// A diagram-js shape or connection, as far as the workspace reads it.
export interface DiagramElement {
  id: string
  type?: string
  x?: number
  y?: number
  width?: number
  height?: number
  waypoints?: unknown
  parent?: DiagramElement
  labelTarget?: unknown
  businessObject?: { name?: unknown }
}

// A diagram-js instance: a bpmn-js modeler or viewer, or one of the Miragon renderers.
export interface DiagramJs {
  get(service: string): any
  destroy(): void
}

export interface DiagramJsSessionOptions {
  exportSource(): Promise<string>
  // The diagram as a light SVG: exports are always light.
  exportSvg(): Promise<string>
  // The element's outline group, or null when the outline leaves it out.
  groupOf(element: DiagramElement): string | null
  // The outline's groups in the notation's order; a group not named here follows them. Without it, in reading order.
  groupOrder?: readonly string[]
  // Within a group, top to bottom first (a Wardley map's value chain), else left to right first.
  readsTopFirst?: boolean
  // False fits beside the first islands only (the palette) and keeps the view when they change (the outline opens): a
  // Wardley map clamps its plot, so a fit beside the outline would push the map off the canvas.
  refitsForIslands?: boolean
  // The element's name for the location field and the outline; empty when it has none.
  labelOf(element: DiagramElement): string
  maxScale?: number
  onDestroy?(): void
}

const REVEAL_DURATION_MS = 240
// Revealing an element zooms in to 100 % when the diagram is shown smaller than this.
const READABLE_SCALE = 0.75

/**
 * The workspace's view on a diagram-js instance: the edits since it opened, the outline and the location of the
 * selection, the zoom and a fit that keeps the islands on the left (palette, outline) free.
 */
export class DiagramJsSession implements ModelerSession {
  private readonly listeners: ((change: SessionChange) => void)[] = []
  private readonly animation: ViewboxAnimation
  private readonly canvasHint = new CanvasHint()
  // The source serialised right after the import (null if that failed): Done compares the current source with it.
  private readonly importedSource: Promise<string | null>
  private leftInset = 0
  // The inset a fit keeps free; without `refitsForIslands`, the first one.
  private fitInset: number | null = null
  private userMovedCanvas = false
  private fitting = false

  constructor(
    protected readonly diagram: DiagramJs,
    private readonly sessionOptions: DiagramJsSessionOptions,
  ) {
    this.importedSource = sessionOptions.exportSource().catch(() => null)
    this.animation = new ViewboxAnimation(this.canvas())
    const eventBus = this.diagram.get('eventBus')
    eventBus.on('commandStack.changed', () => this.emit('model'))
    eventBus.on('selection.changed', () => this.emit('selection'))
    eventBus.on('canvas.viewbox.changed', () => {
      if (!this.fitting) this.userMovedCanvas = true
      this.emit('zoom')
    })
  }

  async exportChanges(): Promise<string | null> {
    const source = await this.exportSource()
    return source === await this.importedSource ? null : source
  }

  exportSource(): Promise<string> {
    return this.sessionOptions.exportSource()
  }

  exportSvg(): Promise<string | null> {
    return this.sessionOptions.exportSvg()
  }

  outline(): OutlineEntry[] {
    const entries = this.shapesInReadingOrder().flatMap((element) => {
      const group = this.sessionOptions.groupOf(element)
      return group === null ? [] : [{ id: element.id, label: this.sessionOptions.labelOf(element) || element.id, group }]
    })
    const order = this.sessionOptions.groupOrder ?? []
    const rank = (group: string) => (order.includes(group) ? order.indexOf(group) : order.length)
    return entries.sort((a, b) => rank(a.group) - rank(b.group))
  }

  reveal(id: string): void {
    const element = this.registry().get(id) as DiagramElement | undefined
    if (!element) return
    // An element inside a collapsed sub-process lives on a plane of its own.
    const canvas = this.canvas()
    const plane = canvas.findRoot?.(element)
    if (plane && plane !== canvas.getRootElement()) canvas.setRootElement(plane)
    this.diagram.get('selection').select(element)
    this.centre(element)
  }

  hint(id: string | null): void {
    this.canvasHint.show(this.registry(), id)
  }

  // The diagram's own name (a BPMN process), then the selected element inside its containers.
  location(): LocationStep[] {
    const root = this.canvas().getRootElement()
    const steps: LocationStep[] = []
    for (let element = this.selected(); element && element !== root; element = element.parent) {
      if (!element.labelTarget) steps.unshift({ id: element.id, label: this.sessionOptions.labelOf(element) || element.id })
    }
    const rootName = root ? this.sessionOptions.labelOf(root) : ''
    return rootName ? [{ id: root.id, label: rootName }, ...steps] : steps
  }

  currentId(): string | null {
    return this.selected()?.id ?? null
  }

  onChange(listener: (change: SessionChange) => void): void {
    this.listeners.push(listener)
  }

  // A new inset refits, unless the user has zoomed or panned since the last fit.
  setLeftInset(width: number): void {
    if (width === this.leftInset) return
    this.leftInset = width
    if (this.fitInset !== null && this.sessionOptions.refitsForIslands === false) return
    this.fitInset = width
    if (!this.userMovedCanvas) this.fit()
  }

  zoom(): number | null {
    return this.canvas().zoom()
  }

  zoomTo(scale: number): void {
    const { outer } = this.canvas().viewbox()
    this.canvas().zoom(scale, { x: (this.leftInset + outer.width) / 2, y: outer.height / 2 })
  }

  fit(): void {
    const canvas = this.canvas()
    this.animation.cancel()
    this.userMovedCanvas = false
    this.fitting = true
    try {
      canvas.resized()
      fitDiagram(canvas, undefined, this.sessionOptions.maxScale, { left: this.fitInset ?? 0 })
    } finally {
      this.fitting = false
    }
  }

  resized(): void {
    this.canvas().resized()
  }

  destroy(): void {
    this.animation.cancel()
    this.canvasHint.clear()
    this.sessionOptions.onDestroy?.()
    this.diagram.destroy()
  }

  protected emit(change: SessionChange): void {
    this.listeners.forEach(listener => listener(change))
  }

  protected canvas(): any {
    return this.diagram.get('canvas')
  }

  private registry(): any {
    return this.diagram.get('elementRegistry')
  }

  private selected(): DiagramElement | undefined {
    return this.diagram.get('selection').get()[0]
  }

  // Shapes left to right, then top to bottom (or the other way round); no labels, no connections, no root.
  private shapesInReadingOrder(): DiagramElement[] {
    const root = this.canvas().getRootElement()
    const byX = (a: DiagramElement, b: DiagramElement) => (a.x ?? 0) - (b.x ?? 0)
    const byY = (a: DiagramElement, b: DiagramElement) => (a.y ?? 0) - (b.y ?? 0)
    const [first, second] = this.sessionOptions.readsTopFirst ? [byY, byX] : [byX, byY]
    return (this.registry().filter((element: DiagramElement) =>
      element !== root && !element.labelTarget && !element.waypoints && element.width !== undefined) as DiagramElement[])
      .sort((a, b) => first(a, b) || second(a, b))
  }

  // A short pan that puts the element in the middle of the canvas the islands leave free; instant with reduced motion.
  private centre(element: DiagramElement): void {
    const { scale, outer } = this.canvas().viewbox()
    const nextScale = scale < READABLE_SCALE ? 1 : scale
    const freeWidth = outer.width - this.leftInset
    const width = outer.width / nextScale
    const height = outer.height / nextScale
    const centreX = (element.x ?? 0) + (element.width ?? 0) / 2
    const centreY = (element.y ?? 0) + (element.height ?? 0) / 2
    const target = Bounds.of({ x: centreX - (this.leftInset + freeWidth / 2) / nextScale, y: centreY - height / 2, width, height })
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    this.animation.to(target, reducedMotion ? 0 : REVEAL_DURATION_MS)
  }
}
