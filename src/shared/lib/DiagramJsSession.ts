import type { LocationStep, ModelerSession, SessionChange } from './notation'
import { fitDiagram } from './utils/fitDiagram'

// A diagram-js shape or connection, as far as the workspace reads it.
export interface DiagramElement {
  id: string
  type?: string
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
  // The element's name for the location field; empty when it has none.
  labelOf(element: DiagramElement): string
  maxScale?: number
  onDestroy?(): void
}

/**
 * The workspace's view on a diagram-js instance: the edits since it opened, the location of the selection, the zoom and
 * a fit that keeps the palette on the left free.
 */
export class DiagramJsSession implements ModelerSession {
  private readonly listeners: ((change: SessionChange) => void)[] = []
  // The source serialised right after the import (null if that failed): Done compares the current source with it.
  private readonly importedSource: Promise<string | null>
  private leftInset = 0
  private userMovedCanvas = false
  private fitting = false

  constructor(
    protected readonly diagram: DiagramJs,
    private readonly sessionOptions: DiagramJsSessionOptions,
  ) {
    this.importedSource = sessionOptions.exportSource().catch(() => null)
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

  onChange(listener: (change: SessionChange) => void): void {
    this.listeners.push(listener)
  }

  // A new inset refits, unless the user has zoomed or panned since the last fit.
  setLeftInset(width: number): void {
    if (width === this.leftInset) return
    this.leftInset = width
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
    this.userMovedCanvas = false
    this.fitting = true
    try {
      canvas.resized()
      fitDiagram(canvas, undefined, this.sessionOptions.maxScale, this.leftInset)
    } finally {
      this.fitting = false
    }
  }

  resized(): void {
    this.canvas().resized()
  }

  destroy(): void {
    this.sessionOptions.onDestroy?.()
    this.diagram.destroy()
  }

  protected emit(change: SessionChange): void {
    this.listeners.forEach(listener => listener(change))
  }

  protected canvas(): any {
    return this.diagram.get('canvas')
  }

  private selected(): DiagramElement | undefined {
    return this.diagram.get('selection').get()[0]
  }
}
