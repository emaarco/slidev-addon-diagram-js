import { DiagramTheme } from '../shared/lib/DiagramTheme'
import type { LiveNotation, LiveViewer, ModelerContainers, ModelerNotation, ModelerSession } from '../shared/lib/notation'
import { BpmnLiveViewer } from './BpmnLiveViewer'
import { type BpmnModelerOptions, BpmnModelerSession } from './BpmnModelerSession'
import { BpmnPathSimulationNotation } from './BpmnPathSimulationNotation'
import { BpmnTokenSimulationNotation } from './BpmnTokenSimulationNotation'

// The diagram bpmn-js' Modeler#createDiagram() starts from.
const BLANK_BPMN = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" targetNamespace="http://bpmn.io/schema/bpmn" id="Definitions_1">
  <bpmn:process id="Process_1" isExecutable="false">
    <bpmn:startEvent id="StartEvent_1" />
  </bpmn:process>
  <bpmndi:BPMNDiagram id="BPMNDiagram_1">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Process_1">
      <bpmndi:BPMNShape id="_BPMNShape_StartEvent_2" bpmnElement="StartEvent_1">
        <dc:Bounds height="36.0" width="36.0" x="173.0" y="102.0" />
      </bpmndi:BPMNShape>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`

export class BpmnModelerNotation implements LiveNotation, ModelerNotation {
  readonly kind = 'BPMN'
  readonly rendering = 'live'
  readonly blankSource = BLANK_BPMN
  readonly sourceFormat = 'XML'
  readonly fileExtension = 'bpmn'
  readonly filePathProp = 'bpmnFilePath'
  readonly hasPropertiesPanel: boolean

  constructor(
    private readonly options: BpmnModelerOptions,
    private readonly theme = new DiagramTheme(),
  ) {
    this.hasPropertiesPanel = !!options.engine
  }

  async createViewer(container: HTMLElement): Promise<LiveViewer> {
    const bpmnRenderer = this.theme.rendererColors()
    const path = this.options.pathSimulation
    if (path) {
      // The path simulation takes the preview: its marks and the token simulation's would cover each other.
      return new BpmnPathSimulationNotation({
        engine: path.engine,
        maxScale: this.options.maxScale,
        theme: this.theme,
        onShown: viewer => void path.data.attach(viewer.pathSimulation, 'tile', true),
        onDestroyed: viewer => path.data.detach(viewer.pathSimulation),
      }).createViewer(container)
    }
    if (!this.options.tokenSimulation) return new BpmnLiveViewer(container, { bpmnRenderer }, this.options.maxScale)
    const { maxScale, dataSimulation, simulations } = this.options
    return new BpmnTokenSimulationNotation({ maxScale, dataSimulation, theme: this.theme, simulation: simulations?.tile }).createViewer(container)
  }

  openModeler(source: string, containers: ModelerContainers): Promise<ModelerSession> {
    return BpmnModelerSession.open(source, containers, this.options, this.theme)
  }
}
