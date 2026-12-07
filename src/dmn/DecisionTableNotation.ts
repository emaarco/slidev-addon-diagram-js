import { DiagramTheme } from '../shared/lib/DiagramTheme'
import type { LiveNotation, LiveViewer } from '../shared/lib/notation'
import type { DecisionSimulation } from './DecisionSimulation'
import { DecisionTableViewer } from './DecisionTableViewer'

export class DecisionTableNotation implements LiveNotation {
  readonly kind = 'DMN'
  readonly rendering = 'live'

  constructor(
    // The tile's simulation: Simulate and the library's inputs in its bottom-left row.
    private readonly simulation: DecisionSimulation,
    private readonly decisionId?: string,
    private readonly theme = new DiagramTheme(),
  ) {}

  async createViewer(container: HTMLElement): Promise<LiveViewer> {
    return new DecisionTableViewer(container, this.simulation, this.decisionId, this.theme)
  }
}
