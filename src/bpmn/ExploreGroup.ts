import { Bounds } from '../shared/lib/Bounds'
import type { DiagramElement } from './DiagramElement'

/** A `bpmn:Group` that frames one shot of a walk through a process. */
export class ExploreGroup {
  private constructor(
    readonly id: string,
    readonly caption: string | null,
    readonly bounds: Bounds,
    // The group and its caption label.
    readonly elementIds: readonly string[],
  ) {}

  static of(group: DiagramElement): ExploreGroup {
    return new ExploreGroup(
      group.id,
      group.businessObject?.categoryValueRef?.value || null,
      Bounds.of({ x: group.x!, y: group.y!, width: group.width!, height: group.height! }),
      group.label ? [group.id, group.label.id] : [group.id],
    )
  }

  /**
   * Whether `element` stays bright while the group is framed: a connection with all its waypoints in the group, a shape
   * with its centre, or as a pool, lane or sub-process around it. A label goes with the element it labels.
   */
  keepsInFocus(element: DiagramElement): boolean {
    const labelled = element.labelTarget ?? element
    if (labelled.waypoints) return labelled.waypoints.every(point => this.bounds.contains(point))
    if (labelled.x === undefined || labelled.y === undefined) return true
    const shape = Bounds.of({ x: labelled.x, y: labelled.y, width: labelled.width ?? 0, height: labelled.height ?? 0 })
    return this.bounds.contains(shape.centre) || shape.encloses(this.bounds)
  }
}
