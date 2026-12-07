import { DiagramTheme } from '../shared/lib/DiagramTheme'
import type { LiveNotation, LiveViewer, ModelerContainers, ModelerNotation, ModelerSession } from '../shared/lib/notation'
import { type DmnModelerOptions, DmnModelerSession } from './DmnModelerSession'
import { DrdLiveViewer } from './DrdLiveViewer'

const BLANK_DMN = `<?xml version="1.0" encoding="UTF-8"?>
<definitions xmlns="https://www.omg.org/spec/DMN/20191111/MODEL/" xmlns:dmndi="https://www.omg.org/spec/DMN/20191111/DMNDI/" id="blank_definitions" name="New Decision Model" namespace="http://camunda.org/schema/1.0/dmn">
  <dmndi:DMNDI>
    <dmndi:DMNDiagram id="DMNDiagram_1" />
  </dmndi:DMNDI>
</definitions>`

export class DmnModelerNotation implements LiveNotation, ModelerNotation {
  readonly kind = 'DMN'
  readonly rendering = 'live'
  readonly blankSource = BLANK_DMN
  readonly sourceFormat = 'XML'
  readonly fileExtension = 'dmn'
  readonly filePathProp = 'dmnFilePath'
  readonly hasPropertiesPanel: boolean

  constructor(
    private readonly options: DmnModelerOptions = {},
    private readonly theme = new DiagramTheme(),
  ) {
    this.hasPropertiesPanel = !!options.engine
  }

  // The tile's DRD, with the tile's simulation.
  async createViewer(container: HTMLElement): Promise<LiveViewer> {
    return new DrdLiveViewer(container, this.theme, this.options.simulations?.tile)
  }

  openModeler(source: string, containers: ModelerContainers): Promise<ModelerSession> {
    return DmnModelerSession.open(source, containers, this.options, this.theme)
  }
}
