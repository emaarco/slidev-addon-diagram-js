import type { BpmnScenarioData } from './BpmnScenarioData'
import { BpmnLiveViewer } from './BpmnLiveViewer'
import { DiagramPathSimulation } from './DiagramPathSimulation'
import { TokenRunStart } from './TokenRunStart'
import type { TokenSimulation } from './TokenSimulation'

export class BpmnSimulationViewer extends BpmnLiveViewer {
  private data: BpmnScenarioData | null = null
  private controlledBy: TokenSimulation | null = null
  private readonly service = (name: string) => this.viewer.get(name)
  private readonly pathSimulation = new DiagramPathSimulation(this.service)

  // The data simulation runs with the tile's data pill: ▶ starts with its scenario and values, and the diagram names
  // the pill's variables once it is shown.
  useScenarioData(data: BpmnScenarioData): void {
    this.data = data
    new TokenRunStart(this.service, data).install()
  }

  // The tile's controls (Simulate, ▶, the log) run this viewer's simulation until it is destroyed.
  useControls(simulation: TokenSimulation): void {
    this.controlledBy = simulation
    simulation.attach(this.service)
  }

  override async show(source: string): Promise<void> {
    await super.show(source)
    void this.data?.attach(this.pathSimulation, 'tile', false)
  }

  override destroy(): void {
    this.data?.detach(this.pathSimulation)
    this.controlledBy?.detach(this.service)
    super.destroy()
  }
}
