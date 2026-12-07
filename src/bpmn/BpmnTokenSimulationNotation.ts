import DataSimulationModule from '@emaarco/bpmn-js-data-simulation'
import tokenSimulationViewer from 'bpmn-js-token-simulation/lib/viewer'
import type { DiagramTheme } from '../shared/lib/DiagramTheme'
import type { LiveNotation } from '../shared/lib/notation'
import type { BpmnScenarioData } from './BpmnScenarioData'
import { BpmnSimulationViewer } from './BpmnSimulationViewer'
import { type Engine, bpmnEngines } from './engines/bpmnEngines'
import type { TokenSimulation } from './TokenSimulation'
import { accentScopeColorsModule, silencedNotificationsModule, tokenSimulationViewerModules } from './tokenSimulationViewerModules'

// The data simulation: the engine reads the conditions and io mappings, the tile's data feeds the start.
export interface BpmnDataSimulationOptions {
  engine: Engine
  // The scenarios and values the tile shares with its workspace; ▶ starts with them.
  data: BpmnScenarioData
}

export interface BpmnTokenSimulationOptions {
  maxScale?: number
  theme?: DiagramTheme
  dataSimulation?: BpmnDataSimulationOptions
  // The tile's controls: Simulate, ▶, the log. Without them the simulation cannot be switched on (its own chrome is hidden).
  simulation?: TokenSimulation
}

export class BpmnTokenSimulationNotation implements LiveNotation {
  readonly kind = 'BPMN'
  readonly rendering = 'live'

  constructor(private readonly options: BpmnTokenSimulationOptions) {}

  async createViewer(container: HTMLElement): Promise<BpmnSimulationViewer> {
    const viewer = new BpmnSimulationViewer(container, await this.viewerOptions(), this.options.maxScale)
    if (this.options.dataSimulation) viewer.useScenarioData(this.options.dataSimulation.data)
    if (this.options.simulation) viewer.useControls(this.options.simulation)
    return viewer
  }

  private async viewerOptions(): Promise<Record<string, unknown>> {
    const bpmnRenderer = this.options.theme?.rendererColors() ?? {}
    const dataSimulation = this.options.dataSimulation
    if (!dataSimulation) return { additionalModules: tokenSimulationViewerModules, bpmnRenderer }

    // A scenarios file that cannot be loaded fails the viewer: the tile says why and tries again on the next slide enter.
    await dataSimulation.data.load()
    return {
      bpmnRenderer,
      additionalModules: [tokenSimulationViewer, DataSimulationModule, silencedNotificationsModule, accentScopeColorsModule],
      moddleExtensions: bpmnEngines[dataSimulation.engine].moddleExtensions,
      dataSimulation: { engine: dataSimulation.engine, scenarios: dataSimulation.data.scenariosJson },
    }
  }
}
