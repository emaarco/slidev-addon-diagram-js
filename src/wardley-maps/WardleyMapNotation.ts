import { Modeler, Viewer } from '@miragon/wardley-renderer'
import commandStackMissingInReadOnlyViewer from 'diagram-js/lib/command/index.js'
import { DiagramTheme } from '../shared/lib/DiagramTheme'
import { type DiagramElement, DiagramJsSession } from '../shared/lib/DiagramJsSession'
import type { ModelerContainers, ModelerNotation, ModelerSession, StaticNotation } from '../shared/lib/notation'
import { StaticSvgRenderer } from '../shared/lib/StaticSvgRenderer'

// The renderer keeps a component's name, type and evolution (0 genesis to 1 commodity) on its shapes.
interface WardleyElement extends DiagramElement {
  wardleyLabel?: unknown
  wardleyType?: unknown
  evolution?: number
}

// The evolution stages by where they end on the x axis.
const STAGES: readonly [end: number, group: string][] = [
  [0.17, 'Genesis'],
  [0.4, 'Custom-built'],
  [0.7, 'Product / rental'],
  [Infinity, 'Commodity / utility'],
]
const OUTLINE_GROUP_ORDER = ['Anchors', ...STAGES.map(([, group]) => group), 'Pipelines', 'Notes']

export class WardleyMapNotation implements StaticNotation, ModelerNotation {
  readonly kind = 'Wardley Map'
  readonly rendering = 'static'
  readonly blankSource = 'title New Map'
  readonly sourceFormat = 'OWM'
  readonly fileExtension = 'owm'
  readonly filePathProp = 'wardleyMapFilePath'

  constructor(private readonly theme = new DiagramTheme()) {}

  async exportSvg(source: string, container: HTMLElement): Promise<string> {
    const viewer = new Viewer({ container, additionalModules: [commandStackMissingInReadOnlyViewer] })
    try {
      await viewer.importDSL(source)
      this.theme.darkCanvas()?.paint(container)
      const { svg } = await viewer.saveSVG()
      return svg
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
      exportSvg: async () => new StaticSvgRenderer().render(new WardleyMapNotation(), await exportSource()),
      groupOf: element => WardleyMapNotation.groupOf(element as WardleyElement),
      groupOrder: OUTLINE_GROUP_ORDER,
      readsTopFirst: true,
      refitsForIslands: false,
      labelOf: element => String((element as WardleyElement).wardleyLabel ?? ''),
      onDestroy: () => stopPainting?.(),
    })
    session.fit()
    return session
  }

  // Anchors, the components by evolution stage, pipelines and notes; the other shapes stay out.
  private static groupOf(element: WardleyElement): string | null {
    switch (element.wardleyType) {
      case 'anchor': return 'Anchors'
      case 'component': return STAGES.find(([end]) => (element.evolution ?? 0) < end)![1]
      case 'pipeline': return 'Pipelines'
      case 'note': return 'Notes'
      default: return null
    }
  }
}
