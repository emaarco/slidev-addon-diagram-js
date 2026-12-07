import DmnViewer from 'dmn-js/lib/Viewer'
import DmnSimulationModule from '@emaarco/dmn-js-simulation'
import { DiagramTheme } from '../shared/lib/DiagramTheme'
import type { LiveViewer } from '../shared/lib/notation'
import { OpenButtonAnchor } from '../shared/lib/OpenButtonAnchor'
import type { DecisionSimulation } from './DecisionSimulation'
import { DecisionTableStage } from './DecisionTableStage'

// The tile fits the whole table, up to 1.3× its native size; below 0.6× it scrolls instead.
const TILE_ZOOM = { min: 0.6, max: 1.3 }

// A decision table on a tile, with the simulation of @emaarco/dmn-js-simulation: Simulate in the tile's bottom-left row
// switches it on, the library's inputs sit beside it and mark the matched rules. The whole table fits the tile, stretched
// to its width, with Open in its head row.
export class DecisionTableViewer implements LiveViewer {
  private readonly viewer: any
  private readonly stage: DecisionTableStage
  private destroyed = false
  private bottomInset = 0

  constructor(
    private readonly container: HTMLElement,
    private readonly simulation: DecisionSimulation,
    private readonly decisionId?: string,
    theme = new DiagramTheme(),
  ) {
    this.stage = new DecisionTableStage(container)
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
    if (this.destroyed) return
    this.stage.markAnnotations(tableView.element.decisionLogic?.rule ?? [])
    this.simulation.attach(this.viewer)
    // A web font that loads later changes the table's size: fit it again then.
    void document.fonts?.ready.then(() => { if (!this.destroyed) this.fit(this.bottomInset) })
  }

  // The whole table in the tile above its bottom row (`bottomInset`: Simulate and the inputs), stretched to the width;
  // Open goes into its head row.
  fit(bottomInset: number): void {
    this.bottomInset = bottomInset
    this.container.style.setProperty('--dmn-table-bottom-row', `${bottomInset}px`)
    this.stage.fit(TILE_ZOOM)
    OpenButtonAnchor.announce(this.container, this.stage.headRow())
  }

  destroy(): void {
    this.destroyed = true
    this.simulation.detach(this.viewer)
    this.viewer.destroy()
  }
}
