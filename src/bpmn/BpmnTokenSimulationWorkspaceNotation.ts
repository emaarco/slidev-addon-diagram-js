import type { ModelerContainers, ModelerNotation, ModelerSession } from '../shared/lib/notation'
import type { BpmnTokenSimulationNotation } from './BpmnTokenSimulationNotation'

/**
 * The workspace of a `BpmnTokenSimulation` tile: the same token simulation (with its data simulation) in the window,
 * read-only. Nothing in it is an edit, so Done never hands a source back.
 */
export class BpmnTokenSimulationWorkspaceNotation implements ModelerNotation {
  readonly kind = 'BPMN'
  // A token simulation always shows its file; the window never opens a blank diagram.
  readonly blankSource = ''
  readonly sourceFormat = 'XML'
  readonly fileExtension = 'bpmn'
  readonly filePathProp = 'bpmnFilePath'

  constructor(private readonly simulation: BpmnTokenSimulationNotation) {}

  async openModeler(source: string, { canvas }: ModelerContainers): Promise<ModelerSession> {
    const viewer = await this.simulation.createViewer(canvas)
    try {
      await viewer.show(source)
    } catch (err) {
      viewer.destroy()
      throw err
    }
    const session = viewer.asSession()
    session.fit()
    return session
  }
}
