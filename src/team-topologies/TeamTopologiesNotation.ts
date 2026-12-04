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

// The renderer keeps a team's name on its shape.
interface TeamTopologiesElement extends DiagramElement {
  ttLabel?: unknown
}

export class TeamTopologiesNotation implements StaticNotation, ModelerNotation {
  readonly kind = 'Team Topologies'
  readonly rendering = 'static'
  readonly blankSource = serializeDocument(emptyDocument())
  readonly fileExtension = 'tt'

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
      labelOf: element => String((element as TeamTopologiesElement).ttLabel ?? ''),
      onDestroy: () => stopPainting?.(),
    })
    session.fit()
    return session
  }

  private parse(source: string): TtDocument {
    const parsed = parseDocument(JSON.parse(source))
    if (!parsed.ok) {
      throw new Error(parsed.error)
    }
    return parsed.document
  }
}
