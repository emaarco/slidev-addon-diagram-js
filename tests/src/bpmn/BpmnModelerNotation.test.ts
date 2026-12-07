import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('bpmn-js/lib/Viewer', async () => ({ default: (await import('./fakeBpmnJs')).FakeBpmnViewer }))
vi.mock('bpmn-js/lib/Modeler', async () => ({ default: (await import('./fakeBpmnJs')).FakeBpmnModeler }))
vi.mock('bpmn-js-token-simulation', () => ({ default: 'token-simulation-modeler' }))
vi.mock('bpmn-js-token-simulation/lib/viewer', () => ({ default: 'token-simulation-viewer' }))
vi.mock('@emaarco/bpmn-js-data-simulation', async importOriginal => ({
  ...await importOriginal<object>(),
  default: 'data-simulation',
  PathSimulationModule: 'path-simulation',
}))
vi.mock('../../../src/bpmn/engines/zeebe', () => ({
  zeebeEngine: { additionalModules: ['zeebe-module'], moddleExtensions: { zeebe: {} } },
}))
vi.mock('../../../src/bpmn/engines/camunda7', () => ({
  camunda7Engine: { additionalModules: ['camunda7-module'], moddleExtensions: { camunda: {} } },
}))

import { DiagramTheme } from '../../../src/shared/lib/DiagramTheme'
import { BpmnModelerNotation } from '../../../src/bpmn/BpmnModelerNotation'
import { BpmnModelerSession } from '../../../src/bpmn/BpmnModelerSession'
import { TokenSimulation } from '../../../src/bpmn/TokenSimulation'
import { bpmnJs, FakeBpmnViewer, SMALL_DIAGRAM } from './fakeBpmnJs'
import { fakeDataSimulationServices, fakeScenarioData } from './fakeScenarioData'

const DEFAULT_OPTIONS = { tokenSimulation: false, transactionBoundaries: false }

describe('BpmnModelerNotation', () => {
  beforeEach(() => bpmnJs.reset())

  it('names its diagram kind BPMN', () => {
    expect(new BpmnModelerNotation(DEFAULT_OPTIONS).kind).toBe('BPMN')
  })

  it('starts a new diagram from a process with a single start event', () => {
    const blank = new DOMParser().parseFromString(new BpmnModelerNotation(DEFAULT_OPTIONS).blankSource, 'application/xml')

    expect(blank.querySelector('parsererror')).toBeNull()
    expect(blank.getElementsByTagName('bpmn:startEvent')).toHaveLength(1)
    expect(blank.getElementsByTagName('bpmndi:BPMNShape')[0].getAttribute('bpmnElement')).toBe('StartEvent_1')
  })

  it('has a properties panel only with an engine', () => {
    expect(new BpmnModelerNotation(DEFAULT_OPTIONS).hasPropertiesPanel).toBe(false)
    expect(new BpmnModelerNotation({ ...DEFAULT_OPTIONS, engine: 'zeebe' }).hasPropertiesPanel).toBe(true)
  })

  describe('createViewer', () => {
    const container = document.createElement('div')

    it('creates a plain viewer without token simulation', async () => {
      await new BpmnModelerNotation(DEFAULT_OPTIONS).createViewer(container)

      expect(FakeBpmnViewer).toHaveBeenCalledWith({ container, bpmnRenderer: {} })
    })

    it('draws the preview in the dark theme', async () => {
      await new BpmnModelerNotation(DEFAULT_OPTIONS, new DiagramTheme('dark')).createViewer(container)

      expect(bpmnJs.lastViewer().options.bpmnRenderer).toEqual({ defaultFillColor: 'transparent', defaultStrokeColor: '#e6e6e6', defaultLabelColor: '#e6e6e6' })
    })

    it('draws the token-simulation preview in the dark theme', async () => {
      await new BpmnModelerNotation({ ...DEFAULT_OPTIONS, tokenSimulation: true }, new DiagramTheme('dark')).createViewer(container)

      expect(bpmnJs.lastViewer().options.bpmnRenderer).toEqual({ defaultFillColor: 'transparent', defaultStrokeColor: '#e6e6e6', defaultLabelColor: '#e6e6e6' })
    })

    it('previews with the path simulation, which joins the tile\'s data once the diagram is shown', async () => {
      const data = fakeScenarioData()
      const pathSimulation = { engine: 'camunda7' as const, data }
      const viewer = await new BpmnModelerNotation({ ...DEFAULT_OPTIONS, tokenSimulation: true, pathSimulation }).createViewer(container)

      expect(bpmnJs.lastViewer().options).toMatchObject({ additionalModules: ['path-simulation'], dataSimulation: { engine: 'camunda7' } })
      await viewer.show('<definitions/>')
      expect(data.attach).toHaveBeenCalledWith(expect.objectContaining({ simulate: expect.any(Function) }), 'tile', true)
      viewer.destroy()
      expect(data.detach).toHaveBeenCalledWith(data.attach.mock.lastCall![0])
    })

    it('adds the token simulation viewer modules with token simulation', async () => {
      await new BpmnModelerNotation({ ...DEFAULT_OPTIONS, tokenSimulation: true }).createViewer(container)

      const { additionalModules } = bpmnJs.lastViewer().options
      expect(additionalModules[0]).toBe('token-simulation-viewer')
      expect(additionalModules[1].notifications[0]).toBe('value')
    })

    it('previews the token simulation with its data simulation', async () => {
      const scenarios = { scenarios: [] }
      bpmnJs.services = fakeDataSimulationServices()
      const dataSimulation = { engine: 'zeebe' as const, data: fakeScenarioData(scenarios) }

      await new BpmnModelerNotation({ ...DEFAULT_OPTIONS, tokenSimulation: true, dataSimulation }).createViewer(container)

      expect(bpmnJs.lastViewer().options).toMatchObject({ dataSimulation: { engine: 'zeebe', scenarios } })
      expect(bpmnJs.lastViewer().options.additionalModules).toContain('data-simulation')
    })

    it('hands the token-simulation preview to the tile\'s controls', async () => {
      const simulations = { tile: new TokenSimulation(), workspace: new TokenSimulation() }

      await new BpmnModelerNotation({ ...DEFAULT_OPTIONS, tokenSimulation: true, simulations }).createViewer(document.createElement('div'))
      bpmnJs.lastViewer().fire('tokenSimulation.toggleMode', { active: true })

      expect(simulations.tile.active.value).toBe(true)
      expect(simulations.workspace.active.value).toBe(false)
    })

    it('fits the preview no further than the max scale', async () => {
      bpmnJs.viewbox = SMALL_DIAGRAM
      const viewer = await new BpmnModelerNotation({ ...DEFAULT_OPTIONS, maxScale: 1 }).createViewer(container)

      viewer.fit!()

      expect(bpmnJs.lastViewer().fittedViewbox()).toMatchObject({ width: 800, height: 500 })
    })

    it('lets the preview grow up to twice its size by default', async () => {
      bpmnJs.viewbox = SMALL_DIAGRAM
      const viewer = await new BpmnModelerNotation(DEFAULT_OPTIONS).createViewer(container)

      viewer.fit!()

      expect(bpmnJs.lastViewer().fittedViewbox()).toMatchObject({ width: 400, height: 250 })
    })
  })

  it('opens a modeler session with its options', async () => {
    const canvas = document.createElement('div')
    const propertiesPanel = document.createElement('div')

    const session = await new BpmnModelerNotation({ ...DEFAULT_OPTIONS, engine: 'zeebe', tokenSimulation: true })
      .openModeler('<definitions/>', { canvas, propertiesPanel })

    expect(session).toBeInstanceOf(BpmnModelerSession)
    expect(bpmnJs.lastModeler().importXML).toHaveBeenCalledWith('<definitions/>')
    expect(bpmnJs.lastModeler().options).toMatchObject({
      container: canvas,
      propertiesPanel: { parent: propertiesPanel },
      additionalModules: ['zeebe-module', 'token-simulation-modeler', expect.objectContaining({ coloredScopes: expect.any(Array) })],
    })
  })

  it('opens the modeler in its theme', async () => {
    await new BpmnModelerNotation(DEFAULT_OPTIONS, new DiagramTheme('dark')).openModeler('<definitions/>', { canvas: document.createElement('div') })

    expect(bpmnJs.lastModeler().options.bpmnRenderer).toEqual(new DiagramTheme('dark').rendererColors())
  })
})
