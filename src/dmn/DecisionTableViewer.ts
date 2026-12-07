import DmnViewer from 'dmn-js/lib/Viewer'
import DmnSimulationModule from '@emaarco/dmn-js-simulation'
import { DiagramTheme } from '../shared/lib/DiagramTheme'
import type { LiveViewer } from '../shared/lib/notation'
import type { DecisionSimulation } from './DecisionSimulation'

// A decision table on a tile, with the simulation of @emaarco/dmn-js-simulation: Simulate in the tile's bottom-left row
// switches it on, the library's inputs sit beside it and mark the matched rules.
export class DecisionTableViewer implements LiveViewer {
  private readonly viewer: any
  private destroyed = false

  constructor(
    container: HTMLElement,
    private readonly simulation: DecisionSimulation,
    private readonly decisionId?: string,
    theme = new DiagramTheme(),
  ) {
    this.viewer = new DmnViewer({
      container,
      common: { dmnSimulation: simulation.config() },
      drd: { drdRenderer: theme.rendererColors() },
      decisionTable: { additionalModules: [DmnSimulationModule.decisionTable] },
    })
  }

  async show(source: string): Promise<void> {
    await this.viewer.importXML(source)
    const tableView = this.viewer.getViews().find((view: any) =>
      view.type === 'decisionTable' && (!this.decisionId || view.element?.id === this.decisionId))
    if (!tableView) {
      throw new Error('No decision table view found in DMN file')
    }
    await this.viewer.open(tableView)
    // A viewer replaced while it imported (a theme switch) never takes the controls.
    if (!this.destroyed) this.simulation.attach(this.viewer)
  }

  destroy(): void {
    this.destroyed = true
    this.simulation.detach(this.viewer)
    this.viewer.destroy()
  }
}
