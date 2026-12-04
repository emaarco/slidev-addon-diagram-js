interface Notation {
  readonly kind: string
}

export interface StaticNotation extends Notation {
  readonly rendering: 'static'
  exportSvg(source: string, container: HTMLElement): Promise<string>
}

export interface LiveViewer {
  show(source: string): Promise<void>
  fit?(): void
  destroy(): void
}

export interface LiveNotation extends Notation {
  readonly rendering: 'live'
  createViewer(container: HTMLElement): Promise<LiveViewer>
}

export type PreviewNotation = StaticNotation | LiveNotation

export interface ModelerContainers {
  canvas: HTMLElement
  // Present exactly when the notation declares `hasPropertiesPanel`.
  propertiesPanel?: HTMLElement
}

// One segment of the workspace's location field after the file name: the diagram, the open view, the selected element.
export interface LocationStep {
  readonly id?: string
  readonly label: string
}

// What changed in a session: the model (an edit), the selection, the open view (a DMN decision) or the zoom.
export type SessionChange = 'model' | 'selection' | 'view' | 'zoom'

export interface ModelerSession {
  // The edited source, or null when the user changed nothing.
  exportChanges(): Promise<string | null>
  // The current state as source text, edits included: what Save writes.
  exportSource(): Promise<string>
  location(): LocationStep[]
  onChange(listener: (change: SessionChange) => void): void
  // The width the canvas islands take on the left (the palette); fitting and zooming keep it free.
  setLeftInset(width: number): void
  // The zoom of the visible canvas (1 = 100 %), null where the view has none (a decision table).
  zoom(): number | null
  // Zooms around the centre of the free canvas.
  zoomTo(scale: number): void
  // Fits the diagram into the free canvas again.
  fit(): void
  resized?(): void
  destroy(): void
}

export interface ModelerNotation extends Notation {
  // The empty diagram a modeler without a file starts from.
  readonly blankSource: string
  // The file extension Save as gives a file (`bpmn`).
  readonly fileExtension: string
  // The modeler gets a properties-panel container (`ModelerContainers.propertiesPanel`).
  readonly hasPropertiesPanel?: boolean
  // Opens the modeler on `source` in the workspace's containers.
  openModeler(source: string, containers: ModelerContainers): Promise<ModelerSession>
}
