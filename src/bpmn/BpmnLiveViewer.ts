import BpmnViewer from 'bpmn-js/lib/Viewer'
import { DiagramJsSession } from '../shared/lib/DiagramJsSession'
import type { LiveViewer } from '../shared/lib/notation'
import { StaticSvgRenderer } from '../shared/lib/StaticSvgRenderer'
import { fitDiagram } from '../shared/lib/utils/fitDiagram'
import { BpmnDiagramNotation } from './BpmnDiagramNotation'
import { bpmnElementName } from './utils/bpmnElementName'
import { BPMN_OUTLINE_GROUP_ORDER, bpmnOutlineGroup } from './utils/bpmnOutlineGroup'

export class BpmnLiveViewer implements LiveViewer {
  protected readonly viewer: InstanceType<typeof BpmnViewer>

  constructor(
    protected readonly container: HTMLElement,
    viewerOptions: Record<string, unknown>,
    protected readonly maxScale?: number,
  ) {
    this.viewer = new BpmnViewer({ container, ...viewerOptions })
  }

  async show(source: string): Promise<void> {
    await this.viewer.importXML(source)
  }

  fit(): void {
    const canvas = this.viewer.get('canvas') as any
    canvas.resized()
    fitDiagram(canvas, undefined, this.maxScale)
  }

  // The shown diagram as a read-only workspace session: location, zoom and fit, never an edit. It owns the viewer.
  asSession(): DiagramJsSession {
    const exportSource = async () => (await this.viewer.saveXML({ format: true })).xml ?? ''
    return new DiagramJsSession(this.viewer as any, {
      exportSource,
      exportSvg: async () => new StaticSvgRenderer().render(new BpmnDiagramNotation(), await exportSource()),
      groupOf: bpmnOutlineGroup,
      groupOrder: BPMN_OUTLINE_GROUP_ORDER,
      labelOf: bpmnElementName,
      maxScale: this.maxScale,
    })
  }

  destroy(): void {
    this.viewer.destroy()
  }
}
