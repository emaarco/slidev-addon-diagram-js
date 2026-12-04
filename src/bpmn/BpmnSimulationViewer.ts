import type { BpmnScenarioData } from './BpmnScenarioData'
import { BpmnLiveViewer } from './BpmnLiveViewer'
import { DiagramPathSimulation } from './DiagramPathSimulation'
import { TokenRunStart } from './TokenRunStart'

// The simulation toggle pill ships at a fixed pixel size and dominates small panes:
// scale it linearly toward this reference width, never past its native size.
const TOGGLE_SCALE_REFERENCE_WIDTH = 600
const TOGGLE_SCALE_FLOOR = 0.5

export class BpmnSimulationViewer extends BpmnLiveViewer {
  private data: BpmnScenarioData | null = null
  private readonly pathSimulation = new DiagramPathSimulation(name => this.viewer.get(name))

  constructor(container: HTMLElement, viewerOptions: Record<string, unknown>, maxScale?: number) {
    super(container, viewerOptions, maxScale)
    container.classList.add('bpmn-simulation-chrome')
  }

  // The data simulation runs with the tile's data pill: ▶ starts with its scenario and values, and the diagram names
  // the pill's variables once it is shown.
  useScenarioData(data: BpmnScenarioData): void {
    this.data = data
    new TokenRunStart(name => this.viewer.get(name), data).install()
  }

  override async show(source: string): Promise<void> {
    await super.show(source)
    void this.data?.attach(this.pathSimulation, 'tile', false)
  }

  override fit(bottomInset = 0): void {
    super.fit(bottomInset)
    const scale = Math.max(TOGGLE_SCALE_FLOOR, Math.min(1, this.container.clientWidth / TOGGLE_SCALE_REFERENCE_WIDTH))
    this.container.style.setProperty('--bts-toggle-scale', String(scale))
  }

  override destroy(): void {
    this.data?.detach(this.pathSimulation)
    super.destroy()
  }
}
