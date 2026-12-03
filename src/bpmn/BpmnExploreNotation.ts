import type { DiagramTheme } from '../shared/lib/DiagramTheme'
import type { LiveNotation, LiveViewer } from '../shared/lib/notation'
import { BpmnExploreViewer } from './BpmnExploreViewer'

export interface BpmnExploreOptions {
  maxScale?: number
  theme?: DiagramTheme
  // Called with every viewer once it has imported its diagram.
  onShown: (viewer: BpmnExploreViewer) => void
}

export class BpmnExploreNotation implements LiveNotation {
  readonly kind = 'BPMN'
  readonly rendering = 'live'

  constructor(private readonly options: BpmnExploreOptions) {}

  async createViewer(container: HTMLElement): Promise<LiveViewer> {
    const { maxScale, theme, onShown } = this.options
    const viewerOptions = { bpmnRenderer: theme?.rendererColors() ?? {} }
    return new BpmnExploreViewer(container, viewerOptions, maxScale, onShown)
  }
}
