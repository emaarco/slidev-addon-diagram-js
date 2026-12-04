import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('bpmn-js/lib/Viewer', async () => ({ default: (await import('./fakeBpmnJs')).FakeBpmnViewer }))
vi.mock('bpmn-js-token-simulation/lib/viewer', () => ({ default: 'token-simulation-viewer' }))
vi.mock('@emaarco/bpmn-js-data-simulation', () => ({ default: 'data-simulation' }))
vi.mock('../../../src/bpmn/engines/zeebe', () => ({
  zeebeEngine: { additionalModules: ['zeebe-module'], moddleExtensions: { zeebe: { name: 'zeebe' } } },
}))
vi.mock('../../../src/bpmn/engines/camunda7', () => ({
  camunda7Engine: { additionalModules: ['camunda7-module'], moddleExtensions: { camunda: { name: 'camunda' } } },
}))

import { DiagramTheme } from '../../../src/shared/lib/DiagramTheme'
import { BpmnSimulationViewer } from '../../../src/bpmn/BpmnSimulationViewer'
import { BpmnTokenSimulationNotation } from '../../../src/bpmn/BpmnTokenSimulationNotation'
import { accentScopeColorsModule, silencedNotificationsModule } from '../../../src/bpmn/tokenSimulationViewerModules'
import { bpmnJs, SMALL_DIAGRAM } from './fakeBpmnJs'
import { fakeDataSimulationServices, fakeScenarioData } from './fakeScenarioData'

const SCENARIOS = { scenarios: [{ id: 'small-order' }] }

describe('BpmnTokenSimulationNotation', () => {
  const container = document.createElement('div')

  beforeEach(() => bpmnJs.reset())

  it('names its diagram kind BPMN', () => {
    expect(new BpmnTokenSimulationNotation({}).kind).toBe('BPMN')
  })

  it('creates a simulation viewer with the plain token simulation', async () => {
    const viewer = await new BpmnTokenSimulationNotation({}).createViewer(container)

    expect(viewer).toBeInstanceOf(BpmnSimulationViewer)
    expect(bpmnJs.lastViewer().options).toEqual({
      container,
      additionalModules: ['token-simulation-viewer', silencedNotificationsModule, accentScopeColorsModule],
      bpmnRenderer: {},
    })
  })

  it('draws the viewer in the dark theme', async () => {
    await new BpmnTokenSimulationNotation({ theme: new DiagramTheme('dark') }).createViewer(container)

    expect(bpmnJs.lastViewer().options.bpmnRenderer).toEqual({ defaultFillColor: 'transparent', defaultStrokeColor: '#e6e6e6', defaultLabelColor: '#e6e6e6' })
  })

  it('silences the token simulation notifications', () => {
    const [, notifications] = silencedNotificationsModule.notifications as [string, { showNotification: () => void }]

    expect(notifications.showNotification()).toBeUndefined()
  })

  it('fits the viewer no further than the max scale', async () => {
    bpmnJs.viewbox = SMALL_DIAGRAM
    const viewer = await new BpmnTokenSimulationNotation({ maxScale: 1 }).createViewer(container)

    viewer.fit!()

    expect(bpmnJs.lastViewer().fittedViewbox()).toMatchObject({ width: 800, height: 500 })
  })

  describe('with data simulation', () => {
    beforeEach(() => { bpmnJs.services = fakeDataSimulationServices() })

    it.each([
      ['zeebe' as const, { zeebe: { name: 'zeebe' } }],
      ['camunda7' as const, { camunda: { name: 'camunda' } }],
    ])('adds the data simulation with the %s moddle and the tile\'s scenarios', async (engine, moddleExtensions) => {
      const notation = new BpmnTokenSimulationNotation({ dataSimulation: { engine, data: fakeScenarioData(SCENARIOS) } })

      await notation.createViewer(container)

      expect(bpmnJs.lastViewer().options).toEqual({
        container,
        additionalModules: ['token-simulation-viewer', 'data-simulation', silencedNotificationsModule, accentScopeColorsModule],
        moddleExtensions,
        dataSimulation: { engine, scenarios: SCENARIOS },
        bpmnRenderer: {},
      })
    })

    it('starts ▶ with the tile\'s data and names its variables once the diagram is shown', async () => {
      const data = fakeScenarioData(SCENARIOS)
      data.runData.mockReturnValue({ scenarioId: 'small-order', variables: { orderTotal: 1290 } })
      const viewer = await new BpmnTokenSimulationNotation({ dataSimulation: { engine: 'zeebe', data } }).createViewer(container)
      const start = vi.fn()

      ;(bpmnJs.services.dataStartForm as { open: (event: unknown, start: () => void) => void }).open({}, start)
      await viewer.show('<definitions/>')

      expect(start).toHaveBeenCalled()
      expect(data.attach).toHaveBeenCalledWith(expect.anything(), 'tile', false)
      viewer.destroy()
      expect(data.detach).toHaveBeenCalledWith(data.attach.mock.lastCall![0])
    })

    it('creates no viewer when the scenarios cannot be loaded', async () => {
      const data = fakeScenarioData()
      data.load.mockRejectedValue(new Error('Failed to fetch BPMN file: 404'))
      const notation = new BpmnTokenSimulationNotation({ dataSimulation: { engine: 'zeebe', data } })

      await expect(notation.createViewer(container)).rejects.toThrow('Failed to fetch BPMN file: 404')
      expect(bpmnJs.viewers).toHaveLength(0)
    })
  })
})
