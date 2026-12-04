import { Modeler, Viewer, saveSVG, type BoardBounds, type EventStormingViewOptions } from '@miragon/event-storming-renderer'
import type Canvas from 'diagram-js/lib/core/Canvas'
import commandStackMissingInReadOnlyViewer from 'diagram-js/lib/command/index.js'
import { DiagramTheme } from '../shared/lib/DiagramTheme'
import { type DiagramElement, DiagramJsSession } from '../shared/lib/DiagramJsSession'
import type { ModelerContainers, ModelerNotation, ModelerSession, StaticNotation } from '../shared/lib/notation'
import { StaticSvgRenderer } from '../shared/lib/StaticSvgRenderer'

// The renderer's own saveSVG() frames a board with 120 px, which leaves it small on a slide.
// 16 px still holds the sticky shadow (5 px offset, 5 px blur).
const EXPORT_MARGIN = 16

// The outline groups the stickies by type in the order of the grammar; drawings stay out.
const OUTLINE_GROUPS: Record<string, string> = {
  event: 'Domain events',
  command: 'Commands',
  aggregate: 'Aggregates',
  policy: 'Policies',
  actor: 'Actors',
  readmodel: 'Read models',
  external: 'External systems',
  hotspot: 'Hotspots',
  note: 'Notes',
}

// The renderer keeps a sticky's text and type on its shapes.
interface EventStormingElement extends DiagramElement {
  eventStormingLabel?: unknown
  eventStormingType?: unknown
}

export class EventStormingNotation implements StaticNotation, ModelerNotation {
  readonly kind = 'Event Storming'
  readonly rendering = 'static'
  readonly blankSource = 'title New Board'
  readonly sourceFormat = 'Storm'
  readonly fileExtension = 'storm'
  readonly filePathProp = 'eventStormingFilePath'

  constructor(
    private readonly theme = new DiagramTheme(),
    private readonly typeCaptions = true,
  ) {}

  async exportSvg(source: string, container: HTMLElement): Promise<string> {
    const viewer = new Viewer({ container, additionalModules: [commandStackMissingInReadOnlyViewer] })
    try {
      viewer.get<EventStormingViewOptions>('eventStormingViewOptions').setTypeCaptionsVisible(this.typeCaptions)
      await viewer.importDSL(source)
      this.theme.darkCanvas()?.paint(container)
      const boardBounds = viewer.get<BoardBounds>('boardBounds').contentBounds(EXPORT_MARGIN)
      return saveSVG(viewer.get<Canvas>('canvas'), boardBounds).svg
    } finally {
      viewer.destroy()
    }
  }

  async openModeler(source: string, { canvas }: ModelerContainers): Promise<ModelerSession> {
    const modeler = new Modeler({ container: canvas })
    await modeler.importDSL(source)
    const stopPainting = this.theme.darkCanvas()?.follow(canvas)
    const exportSource = async () => modeler.exportDSL()

    const session = new DiagramJsSession(modeler, {
      exportSource,
      exportSvg: async () => new StaticSvgRenderer().render(new EventStormingNotation(undefined, this.typeCaptions), await exportSource()),
      groupOf: element => OUTLINE_GROUPS[String((element as EventStormingElement).eventStormingType)] ?? null,
      groupOrder: Object.values(OUTLINE_GROUPS),
      labelOf: element => String((element as EventStormingElement).eventStormingLabel ?? ''),
      onDestroy: () => stopPainting?.(),
    })
    session.fit()
    return session
  }
}
