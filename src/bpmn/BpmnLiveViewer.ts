import BpmnViewer from 'bpmn-js/lib/Viewer'
import { DiagramJsSession } from '../shared/lib/DiagramJsSession'
import type { LiveViewer } from '../shared/lib/notation'
import { fitDiagram } from '../shared/lib/utils/fitDiagram'
import { bpmnElementName } from './utils/bpmnElementName'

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
    return new DiagramJsSession(this.viewer as any, {
      exportSource: async () => (await this.viewer.saveXML({ format: true })).xml ?? '',
      labelOf: bpmnElementName,
      maxScale: this.maxScale,
    })
  }

  destroy(): void {
    this.viewer.destroy()
  }
}
