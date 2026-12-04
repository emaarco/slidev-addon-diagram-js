import { Modeler, Viewer } from '@miragon/team-topologies-renderer'
import {
  type TtDocument,
  emptyDocument,
  parseDocument,
  serializeDocument,
} from '@miragon/team-topologies-schema-model'
import { DiagramTheme } from '../shared/lib/DiagramTheme'
import { type DiagramElement, DiagramJsSession } from '../shared/lib/DiagramJsSession'
import type { ModelerContainers, ModelerNotation, ModelerSession, StaticNotation } from '../shared/lib/notation'
import { StaticSvgRenderer } from '../shared/lib/StaticSvgRenderer'
import { Bounds } from '../shared/lib/Bounds'

// Teams in the book's order, then the interactions by mode, then flows and notes.
const OUTLINE_GROUPS: Record<string, string> = {
  'stream-aligned': 'Stream-aligned',
  'platform': 'Platform',
  'enabling': 'Enabling',
  'complicated-subsystem': 'Complicated subsystem',
  'collaboration': 'Collaboration',
  'x-as-a-service': 'X-as-a-Service',
  'facilitating': 'Facilitating',
  'flow': 'Flows',
  'annotation': 'Notes',
}

// The renderer keeps a team's name and type on its shapes.
interface TeamTopologiesElement extends DiagramElement {
  ttLabel?: unknown
  teamType?: unknown
  // An interaction's mode (`collaboration`).
  mode?: unknown
  ttKind?: unknown
}

export class TeamTopologiesNotation implements StaticNotation, ModelerNotation {
  readonly kind = 'Team Topologies'
  readonly rendering = 'static'
  readonly blankSource = serializeDocument(emptyDocument())
  readonly sourceFormat = 'JSON'
  readonly fileExtension = 'tt'
  readonly filePathProp = 'teamTopologiesFilePath'

  constructor(private readonly theme = new DiagramTheme()) {}

  async exportSvg(source: string, container: HTMLElement): Promise<string> {
    const teamTopologies = this.parse(source)

    const viewer = new Viewer({ container })
    try {
      viewer.importDocument(teamTopologies)
      this.theme.darkCanvas()?.paint(container)
      return viewer.saveSVG().svg
    } finally {
      viewer.destroy()
    }
  }

  async openModeler(source: string, { canvas }: ModelerContainers): Promise<ModelerSession> {
    const modeler = new Modeler({ container: canvas })
    modeler.importDocument(this.parse(source))
    const stopPainting = this.theme.darkCanvas()?.follow(canvas)
    const exportSource = async () => serializeDocument(modeler.exportDocument())

    const session = new DiagramJsSession(modeler, {
      exportSource,
      exportSvg: async () => new StaticSvgRenderer().render(new TeamTopologiesNotation(), await exportSource()),
      groupOf: element => TeamTopologiesNotation.groupOf(element as TeamTopologiesElement),
      groupOrder: Object.values(OUTLINE_GROUPS),
      labelOf: element => TeamTopologiesNotation.labelOf(element as TeamTopologiesElement, modeler.get('elementRegistry')),
      onDestroy: () => stopPainting?.(),
    })
    session.fit()
    return session
  }

  private static groupOf(element: TeamTopologiesElement): string | null {
    return OUTLINE_GROUPS[String(element.teamType ?? element.mode ?? element.ttKind)] ?? null
  }

  // The file names no teams on an interaction: it is named after the teams its shape touches, `A ↔ B` for a
  // collaboration, `A → B` left to right otherwise.
  private static labelOf(element: TeamTopologiesElement, registry: { filter(match: (candidate: TeamTopologiesElement) => boolean): TeamTopologiesElement[] }): string {
    if (element.ttKind !== 'interaction') return String(element.ttLabel ?? '')
    const area = TeamTopologiesNotation.boundsOf(element)
    const teams = registry
      .filter(candidate => candidate.ttKind === 'team' && TeamTopologiesNotation.boundsOf(candidate).overlaps(area))
      .sort((a, b) => (a.x ?? 0) - (b.x ?? 0))
    if (teams.length < 2) return String(element.ttLabel ?? '')
    return teams.map(team => String(team.ttLabel ?? team.id)).join(element.mode === 'collaboration' ? ' ↔ ' : ' → ')
  }

  private static boundsOf(element: TeamTopologiesElement): Bounds {
    return Bounds.of({ x: element.x ?? 0, y: element.y ?? 0, width: element.width ?? 0, height: element.height ?? 0 })
  }

  private parse(source: string): TtDocument {
    const parsed = parseDocument(JSON.parse(source))
    if (!parsed.ok) {
      throw new Error(parsed.error)
    }
    return parsed.document
  }
}
