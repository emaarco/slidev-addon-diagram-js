import DmnViewer from 'dmn-js/lib/Viewer'
import DmnSimulationModule from '@emaarco/dmn-js-simulation'
import { DiagramTheme } from '../shared/lib/DiagramTheme'
import type { LiveViewer } from '../shared/lib/notation'
import type { DecisionSimulation } from './DecisionSimulation'
import { fitActiveDrd } from './utils/fitActiveDrd'

// The DRD on a tile. With a simulation, Simulate in the tile's bottom-left row runs the whole graph from the input
// data (the library's fields beside it) and marks every decision that fired with its result.
export class DrdLiveViewer implements LiveViewer {
  private readonly viewer: any
  private destroyed = false

  constructor(container: HTMLElement, theme = new DiagramTheme(), private readonly simulation?: DecisionSimulation) {
    const drd: Record<string, unknown> = { drdRenderer: theme.rendererColors() }
    if (simulation) drd.additionalModules = [DmnSimulationModule.decisionRequirementsDiagram]
    this.viewer = new DmnViewer({ container, drd, common: simulation ? { dmnSimulation: simulation.config() } : {} })
  }

  async show(source: string): Promise<void> {
    await this.viewer.importXML(source)
    const drdView = this.viewer.getViews().find((view: any) => view.type === 'drd')
    if (drdView) await this.viewer.open(drdView)
    // A viewer replaced while it imported (a theme switch) never takes the controls.
    if (!this.destroyed) this.simulation?.attach(this.viewer)
  }

  // Above the tile's bottom row (Simulate and the inputs).
  fit(bottomInset: number): void {
    fitActiveDrd(this.viewer, 0, bottomInset)
  }

  destroy(): void {
    this.destroyed = true
    this.simulation?.detach(this.viewer)
    this.viewer.destroy()
  }
}
