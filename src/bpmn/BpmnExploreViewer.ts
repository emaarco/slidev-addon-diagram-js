import { Bounds } from '../shared/lib/Bounds'
import { ViewboxAnimation } from '../shared/lib/ViewboxAnimation'
import type { CanvasSize, ViewboxBounds } from '../shared/lib/utils/fittedViewbox'
import { BpmnLiveViewer } from './BpmnLiveViewer'
import type { DiagramElement } from './DiagramElement'
import type { ExploreGroup } from './ExploreGroup'
import { ExploreGroups } from './ExploreGroups'
import type { ExploreStep } from './ExploreStep'

// Marks a group and its caption, which only frame a shot and are not drawn.
const HIDDEN_GROUP_MARKER = 'bpmn-explore-group'
// Marks what lies outside the framed group.
const DIMMED_MARKER = 'bpmn-explore-dimmed'
// How long the dimming takes to fade, read by the stylesheet (src/bpmn/bpmn.css).
const FADE_DURATION_PROPERTY = '--bpmn-explore-transition'

interface ExploreCanvas {
  resized(): void
  viewbox(box?: ViewboxBounds): ViewboxBounds & { inner?: ViewboxBounds, outer?: CanvasSize }
  getRootElement(): DiagramElement
  addMarker(id: string, marker: string): void
  removeMarker(id: string, marker: string): void
}

/**
 * A bpmn-js viewer that walks through a process group by group: `focus` frames one `bpmn:Group` and dims what lies
 * outside it. The groups only frame the shots and are not drawn.
 */
export class BpmnExploreViewer extends BpmnLiveViewer {
  private groups = ExploreGroups.none()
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
    this.groups = ExploreGroups.in(this.elements)
    this.groups.elementIds.forEach(id => this.canvas.addMarker(id, HIDDEN_GROUP_MARKER))
    this.onShown(this)
  }

  /**
   * Frames the group `step` names and dims what lies outside it, or shows the whole process for `'all'`. Moves the
   * camera and fades over `durationMs`. Returns the group's caption. Throws before changing the view when the process
   * has no such group.
   */
  focus(step: ExploreStep, durationMs: number): string | null {
    const group = step === 'all' ? null : this.groups.named(step)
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

  private dim(group: ExploreGroup | null): void {
    this.dimmedIds.forEach(id => this.canvas.removeMarker(id, DIMMED_MARKER))
    this.dimmedIds = group ? this.elementsOutside(group).map(element => element.id) : []
    this.dimmedIds.forEach(id => this.canvas.addMarker(id, DIMMED_MARKER))
  }

  private elementsOutside(group: ExploreGroup): DiagramElement[] {
    const rootId = this.canvas.getRootElement().id
    return this.elements.filter(element => element.id !== rootId
      && !this.groups.elementIds.has(element.id)
      && !group.keepsInFocus(element))
  }

  private moveCamera(durationMs: number): void {
    const { inner, outer } = this.canvas.viewbox()
    const shown = this.focusedGroup?.bounds ?? (inner && Bounds.of(inner))
    const target = shown && outer ? shown.fittedInto(outer, this.maxScale) : null
    if (target) this.camera.to(target, durationMs)
  }
}
