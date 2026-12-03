import { ViewboxAnimation } from '../shared/lib/ViewboxAnimation'
import { containsPoint } from '../shared/lib/utils/containsPoint'
import { enclosesBounds } from '../shared/lib/utils/enclosesBounds'
import { type CanvasSize, fittedViewbox, type ViewboxBounds } from '../shared/lib/utils/fittedViewbox'
import { BpmnLiveViewer } from './BpmnLiveViewer'
import type { ExploreStep } from './ExploreStep'

// Marks a group and its caption, which only frame a shot and are not drawn.
const HIDDEN_GROUP_MARKER = 'bpmn-explore-group'
// Marks what lies outside the framed group.
const DIMMED_MARKER = 'bpmn-explore-dimmed'
// How long the dimming takes to fade, read by the stylesheet (src/bpmn/bpmn.css).
const FADE_DURATION_PROPERTY = '--bpmn-explore-transition'

// The parts of a diagram-js element the walk reads.
interface DiagramElement {
  id: string
  type?: string
  x?: number
  y?: number
  width?: number
  height?: number
  waypoints?: { x: number, y: number }[]
  label?: DiagramElement
  labelTarget?: DiagramElement
  businessObject?: { categoryValueRef?: { value?: string } }
}

interface ExploreCanvas {
  resized(): void
  viewbox(box?: ViewboxBounds): ViewboxBounds & { inner?: ViewboxBounds, outer?: CanvasSize }
  getRootElement(): DiagramElement
  addMarker(id: string, marker: string): void
  removeMarker(id: string, marker: string): void
}

interface ExploreGroup {
  readonly id: string
  readonly caption: string | null
  readonly bounds: ViewboxBounds
  // The group and its caption label.
  readonly elementIds: readonly string[]
}

/**
 * A bpmn-js viewer that walks through a process group by group: `focus` frames one `bpmn:Group` and dims what lies
 * outside it. The groups only frame the shots and are not drawn.
 */
export class BpmnExploreViewer extends BpmnLiveViewer {
  private groups: readonly ExploreGroup[] = []
  private groupElementIds: ReadonlySet<string> = new Set()
  private focusedGroup: ExploreGroup | null = null
  private dimmedIds: readonly string[] = []
  private readonly camera = new ViewboxAnimation(this.canvas)

  constructor(
    container: HTMLElement,
    viewerOptions: Record<string, unknown>,
    maxScale: number | undefined,
    private readonly onShown: (viewer: BpmnExploreViewer) => void,
  ) {
    super(container, viewerOptions, maxScale)
  }

  override async show(source: string): Promise<void> {
    await super.show(source)
    this.camera.cancel()
    this.focusedGroup = null
    this.dimmedIds = []
    this.groups = this.readGroups()
    this.groupElementIds = new Set(this.groups.flatMap(group => group.elementIds))
    this.groupElementIds.forEach(id => this.canvas.addMarker(id, HIDDEN_GROUP_MARKER))
    this.onShown(this)
  }

  /**
   * Frames the group `step` names and dims what lies outside it, or shows the whole process for `'all'`. Moves the
   * camera and fades over `durationMs`. Returns the group's caption. Throws before changing the view when the process
   * has no such group.
   */
  focus(step: ExploreStep, durationMs: number): string | null {
    const group = step === 'all' ? null : this.groupNamed(step)
    this.focusedGroup = group
    this.container.style.setProperty(FADE_DURATION_PROPERTY, `${durationMs}ms`)
    this.dim(group)
    this.moveCamera(durationMs)
    return group?.caption ?? null
  }

  // Keeps the framed group, or the whole process, in view when the canvas changes its size.
  override fit(): void {
    this.canvas.resized()
    this.moveCamera(0)
  }

  override destroy(): void {
    this.camera.cancel()
    super.destroy()
  }

  private get canvas(): ExploreCanvas {
    return this.viewer.get('canvas') as ExploreCanvas
  }

  private get elements(): DiagramElement[] {
    return (this.viewer.get('elementRegistry') as { getAll(): DiagramElement[] }).getAll()
  }

  private readGroups(): ExploreGroup[] {
    return this.elements
      .filter(element => element.type === 'bpmn:Group')
      .map(group => ({
        id: group.id,
        caption: group.businessObject?.categoryValueRef?.value || null,
        bounds: { x: group.x!, y: group.y!, width: group.width!, height: group.height! },
        elementIds: group.label ? [group.id, group.label.id] : [group.id],
      }))
  }

  private groupNamed(step: string): ExploreGroup {
    const group = this.groups.find(candidate => candidate.id === step)
      ?? this.groups.find(candidate => candidate.caption === step)
    if (!group) throw new Error(`The process has no group "${step}"`)
    return group
  }

  private dim(group: ExploreGroup | null): void {
    this.dimmedIds.forEach(id => this.canvas.removeMarker(id, DIMMED_MARKER))
    this.dimmedIds = group ? this.elementsOutside(group.bounds).map(element => element.id) : []
    this.dimmedIds.forEach(id => this.canvas.addMarker(id, DIMMED_MARKER))
  }

  private elementsOutside(bounds: ViewboxBounds): DiagramElement[] {
    const rootId = this.canvas.getRootElement().id
    return this.elements.filter(element => element.id !== rootId
      && !this.groupElementIds.has(element.id)
      && !this.staysInFocus(element.labelTarget ?? element, bounds))
  }

  // A connection stays with all its waypoints in the group; a shape with its centre, or as a pool, lane or
  // sub-process around the group. A label goes with the element it labels.
  private staysInFocus(element: DiagramElement, group: ViewboxBounds): boolean {
    if (element.waypoints) return element.waypoints.every(point => containsPoint(group, point))
    if (element.x === undefined || element.y === undefined) return true
    const bounds = { x: element.x, y: element.y, width: element.width ?? 0, height: element.height ?? 0 }
    const centre = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }
    return containsPoint(group, centre) || enclosesBounds(bounds, group)
  }

  private moveCamera(durationMs: number): void {
    const { inner, outer } = this.canvas.viewbox()
    const shown = this.focusedGroup?.bounds ?? inner
    const target = shown && outer ? fittedViewbox(shown, outer, undefined, this.maxScale) : null
    if (target) this.camera.to(target, durationMs)
  }
}
