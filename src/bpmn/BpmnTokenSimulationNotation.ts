import DataSimulationModule from '@emaarco/bpmn-js-data-simulation'
import tokenSimulationViewer from 'bpmn-js-token-simulation/lib/viewer'
import type { DiagramTheme } from '../shared/lib/DiagramTheme'
import type { LiveNotation } from '../shared/lib/notation'
import { BpmnSimulationViewer } from './BpmnSimulationViewer'
import { type Engine, bpmnEngines } from './engines/bpmnEngines'
import { accentScopeColorsModule, silencedNotificationsModule, tokenSimulationViewerModules } from './tokenSimulationViewerModules'

// The data simulation: the engine reads the conditions and io mappings, the scenarios feed the start.
export interface BpmnDataSimulationOptions {
  engine: Engine
  loadScenarios: () => Promise<unknown>
}

export interface BpmnTokenSimulationOptions {
  maxScale?: number
  theme?: DiagramTheme
  dataSimulation?: BpmnDataSimulationOptions
}

export class BpmnTokenSimulationNotation implements LiveNotation {
  readonly kind = 'BPMN'
  readonly rendering = 'live'

  constructor(private readonly options: BpmnTokenSimulationOptions) {}

  async createViewer(container: HTMLElement): Promise<BpmnSimulationViewer> {
    return new BpmnSimulationViewer(container, await this.viewerOptions(), this.options.maxScale)
  }

  private async viewerOptions(): Promise<Record<string, unknown>> {
    const bpmnRenderer = this.options.theme?.rendererColors() ?? {}
    const dataSimulation = this.options.dataSimulation
    if (!dataSimulation) return { additionalModules: tokenSimulationViewerModules, bpmnRenderer }

    return {
      bpmnRenderer,
      additionalModules: [tokenSimulationViewer, DataSimulationModule, silencedNotificationsModule, accentScopeColorsModule],
      moddleExtensions: bpmnEngines[dataSimulation.engine].moddleExtensions,
      dataSimulation: { engine: dataSimulation.engine, scenarios: await dataSimulation.loadScenarios() },
    }
  }
}
