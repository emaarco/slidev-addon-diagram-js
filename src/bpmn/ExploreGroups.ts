import type { DiagramElement } from './DiagramElement'
import { ExploreGroup } from './ExploreGroup'
import type { ExploreStep } from './ExploreStep'

/** The `bpmn:Group`s of a process a walk can frame, and the elements that draw them. */
export class ExploreGroups {
  // The groups and their caption labels, which only frame the shots and are not drawn.
  readonly elementIds: ReadonlySet<string>

  private constructor(private readonly groups: readonly ExploreGroup[]) {
    this.elementIds = new Set(groups.flatMap(group => group.elementIds))
  }

  static none(): ExploreGroups {
    return new ExploreGroups([])
  }

  static in(elements: readonly DiagramElement[]): ExploreGroups {
    return new ExploreGroups(elements.filter(element => element.type === 'bpmn:Group').map(ExploreGroup.of))
  }

  // The group with the id `step`, else the one with the caption `step`; throws when the process has neither.
  named(step: ExploreStep): ExploreGroup {
    const group = this.groups.find(candidate => candidate.id === step)
      ?? this.groups.find(candidate => candidate.caption === step)
    if (!group) throw new Error(`The process has no group "${step}"`)
    return group
  }
}
