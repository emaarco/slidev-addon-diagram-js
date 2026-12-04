import BpmnModeler from 'bpmn-js/lib/Modeler'
import tokenSimulationModeler from 'bpmn-js-token-simulation'
import { PathSimulationModule } from '@emaarco/bpmn-js-data-simulation'
import { DiagramJsSession } from '../shared/lib/DiagramJsSession'
import { DiagramTheme } from '../shared/lib/DiagramTheme'
import type { ModelerContainers } from '../shared/lib/notation'
import { DiagramPathSimulation } from './DiagramPathSimulation'
import { type Engine, bpmnEngines } from './engines/bpmnEngines'
import type { PathSimulationTarget } from './PathSimulationTarget'
import { bpmnElementName } from './utils/bpmnElementName'

interface BpmnModelerPathOptions {
  // The expression language the conditions are read in.
  engine: Engine
  // The diagram the path is marked on: the preview's viewer, the open modeler, or null once that is gone.
  onTarget: (target: PathSimulationTarget | null, of: 'preview' | 'modeler') => void
  // Every edit in the modeler, so the path follows it.
  onModelChanged: () => void
}

export interface BpmnModelerOptions {
  engine?: Engine
  tokenSimulation: boolean
  transactionBoundaries: boolean
  pathSimulation?: BpmnModelerPathOptions
  maxScale?: number
}

export class BpmnModelerSession extends DiagramJsSession {
  private constructor(
    private readonly modeler: InstanceType<typeof BpmnModeler>,
    options: BpmnModelerOptions,
  ) {
    super(modeler as any, {
      exportSource: async () => (await modeler.saveXML({ format: true })).xml ?? '',
      labelOf: bpmnElementName,
      maxScale: options.maxScale,
      onDestroy: () => options.pathSimulation?.onTarget(null, 'modeler'),
    })
    const eventBus = modeler.get('eventBus') as any
    eventBus.on('commandStack.changed', () => options.pathSimulation?.onModelChanged())
  }

  static async open(source: string, containers: ModelerContainers, options: BpmnModelerOptions, theme = new DiagramTheme()): Promise<BpmnModelerSession> {
    const modeler = new BpmnModeler(BpmnModelerSession.modelerConfig(containers, options, theme))
    try {
      await modeler.importXML(source)
    } catch (err) {
      modeler.destroy()
      throw err
    }

    const session = new BpmnModelerSession(modeler, options)
    session.fit()
    if (options.transactionBoundaries) session.showTransactionBoundaries(options.engine)
    options.pathSimulation?.onTarget(new DiagramPathSimulation(name => modeler.get(name)), 'modeler')
    return session
  }

  private showTransactionBoundaries(engine?: Engine): void {
    if (!engine || !bpmnEngines[engine].supportsTransactionBoundaries) {
      console.warn('[BpmnModeler] transactionBoundaries requires engine="camunda7"; ignoring.')
      return
    }
    const transactionBoundaries = this.modeler.get('transactionBoundaries') as any
    transactionBoundaries.show()
  }

  private static modelerConfig(containers: ModelerContainers, options: BpmnModelerOptions, theme: DiagramTheme): Record<string, unknown> {
    const config: Record<string, unknown> = { container: containers.canvas, bpmnRenderer: theme.rendererColors() }
    const additionalModules: any[] = []

    if (options.engine) {
      const engine = bpmnEngines[options.engine]
      config.moddleExtensions = engine.moddleExtensions
      additionalModules.push(...engine.additionalModules)
    }
    if (containers.propertiesPanel) config.propertiesPanel = { parent: containers.propertiesPanel }
    if (options.tokenSimulation) additionalModules.push(tokenSimulationModeler)
    if (options.pathSimulation) {
      additionalModules.push(PathSimulationModule)
      config.dataSimulation = { engine: options.pathSimulation.engine }
    }
    if (additionalModules.length) config.additionalModules = additionalModules

    return config
  }
}
