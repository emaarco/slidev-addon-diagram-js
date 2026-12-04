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

// The label of the source toggle and of Copy in the More menu.
export type SourceFormat = 'XML' | 'JSON' | 'OWM' | 'Storm'

// One element in the outline, under the group of its kind (`Tasks`, `Decisions`, `Stream aligned`).
export interface OutlineEntry {
  readonly id: string
  readonly label: string
  readonly group: string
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
  // The open diagram as a light SVG (exports are always light), or null where the view has none (a decision table).
  exportSvg(): Promise<string | null>
  // The elements to jump to, grouped by kind, in reading order.
  outline(): OutlineEntry[]
  // Selects the element and moves it into view; DMN may open another view first.
  reveal(id: string): void | Promise<void>
  // Outlines an element on the canvas while the outline hovers it; null removes the outline.
  hint(id: string | null): void
  location(): LocationStep[]
  // The element the outline and the source view mark: the selection, else the open view's element.
  currentId(): string | null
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
  readonly sourceFormat: SourceFormat
  // The file extension Save as gives a file (`bpmn`).
  readonly fileExtension: string
  // The component prop that names the file (`bpmnFilePath`): Save as into the deck shows it to copy.
  readonly filePathProp: string
  // The modeler gets a properties-panel container (`ModelerContainers.propertiesPanel`).
  readonly hasPropertiesPanel?: boolean
  // Opens the modeler on `source` in the workspace's containers.
  openModeler(source: string, containers: ModelerContainers): Promise<ModelerSession>
}
