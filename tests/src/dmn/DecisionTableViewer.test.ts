import { describe, it, expect, vi, beforeEach } from 'vitest'

const { MockDmnViewer, viewer } = vi.hoisted(() => ({
  MockDmnViewer: vi.fn(),
  viewer: {
    importXML: vi.fn(),
    getViews: vi.fn(),
    open: vi.fn(),
    destroy: vi.fn(),
    getActiveViewer: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
  },
}))

vi.mock('dmn-js/lib/Viewer', () => ({ default: MockDmnViewer }))

import DmnSimulationModule from '@emaarco/dmn-js-simulation'
import { DecisionSimulation } from '../../../src/dmn/DecisionSimulation'
import { DecisionTableNotation } from '../../../src/dmn/DecisionTableNotation'
import { DecisionTableViewer } from '../../../src/dmn/DecisionTableViewer'
import { DiagramTheme } from '../../../src/shared/lib/DiagramTheme'
import { OpenButtonAnchor } from '../../../src/shared/lib/OpenButtonAnchor'

const DRD_VIEW = { type: 'drd' }
const FIRST_TABLE = { type: 'decisionTable', element: { id: 'Decision_First' } }
const SECOND_TABLE = { type: 'decisionTable', element: { id: 'Decision_Second' } }

describe('DecisionTableViewer', () => {
  let container: HTMLDivElement
  let simulation: DecisionSimulation

  beforeEach(() => {
    container = document.createElement('div')
    simulation = DecisionSimulation.pair().tile
    viewer.importXML.mockResolvedValue(undefined)
    viewer.getViews.mockReturnValue([DRD_VIEW, FIRST_TABLE, SECOND_TABLE])
    viewer.open.mockResolvedValue(undefined)
    MockDmnViewer.mockImplementation(function () { return viewer })
  })

  it('creates a dmn-js viewer in the container, its tables with the simulation, in the tile\'s state', () => {
    new DecisionTableViewer(container, simulation)

    expect(MockDmnViewer).toHaveBeenCalledWith({
      container,
      common: { dmnSimulation: expect.objectContaining({ active: false, layout: 'inline' }) },
      drd: { drdRenderer: {} },
      decisionTable: { additionalModules: [DmnSimulationModule.decisionTable] },
    })
  })

  it('draws the DRD view in the dark theme', () => {
    new DecisionTableViewer(container, simulation, undefined, new DiagramTheme('dark'))

    expect(MockDmnViewer.mock.lastCall![0].drd).toEqual({ drdRenderer: new DiagramTheme('dark').rendererColors() })
  })

  it('hands the shown table to the simulation, and takes it back when destroyed', async () => {
    const attach = vi.spyOn(simulation, 'attach').mockImplementation(() => {})
    const detach = vi.spyOn(simulation, 'detach').mockImplementation(() => {})
    const tableViewer = new DecisionTableViewer(container, simulation)

    await tableViewer.show('<definitions/>')
    expect(attach).toHaveBeenCalledWith(viewer)
    tableViewer.destroy()
    expect(detach).toHaveBeenCalledWith(viewer)
  })

  it('marks the shown table when none of its rules has an annotation', async () => {
    viewer.getViews.mockReturnValue([
      { type: 'decisionTable', element: { id: 'Plain', decisionLogic: { rule: [{ description: '' }] } } },
      { type: 'decisionTable', element: { id: 'Annotated', decisionLogic: { rule: [{ description: 'Weekends only' }] } } },
    ])

    await new DecisionTableViewer(container, simulation, 'Plain').show('<definitions/>')
    expect(container.classList).toContain('decision-table-without-annotations')

    await new DecisionTableViewer(container, simulation, 'Annotated').show('<definitions/>')
    expect(container.classList).not.toContain('decision-table-without-annotations')
  })

  it('never hands a viewer destroyed while it imported to the simulation', async () => {
    const attach = vi.spyOn(simulation, 'attach').mockImplementation(() => {})
    let finishImport: () => void = () => {}
    viewer.importXML.mockReturnValue(new Promise<void>((resolve) => { finishImport = resolve }))
    const tableViewer = new DecisionTableViewer(container, simulation)

    const shown = tableViewer.show('<definitions/>')
    tableViewer.destroy()
    finishImport()
    await shown

    expect(attach).not.toHaveBeenCalled()
  })

  it('fits the table above the tile\'s bottom row and announces its head row for Open', () => {
    const heard = vi.fn()
    container.addEventListener(OpenButtonAnchor.event, event => heard(OpenButtonAnchor.rowOf(event)))
    const tableViewer = new DecisionTableViewer(container, simulation)

    tableViewer.fit(30)

    expect(container.style.getPropertyValue('--dmn-table-bottom-row')).toBe('30px')
    // jsdom draws no head row: Open stays in its corner.
    expect(heard).toHaveBeenCalledWith(null)
  })

  it('imports the source and opens the first decision table', async () => {
    await new DecisionTableViewer(container, simulation).show('<definitions/>')

    expect(viewer.importXML).toHaveBeenCalledWith('<definitions/>')
    expect(viewer.open).toHaveBeenCalledWith(FIRST_TABLE)
  })

  it('opens the decision table selected by decisionId', async () => {
    await new DecisionTableViewer(container, simulation, 'Decision_Second').show('<definitions/>')

    expect(viewer.open).toHaveBeenCalledWith(SECOND_TABLE)
  })

  it('throws when the file has no decision table', async () => {
    viewer.getViews.mockReturnValue([DRD_VIEW])

    await expect(new DecisionTableViewer(container, simulation).show('<xml/>')).rejects.toThrow('No decision table view found')
    expect(viewer.open).not.toHaveBeenCalled()
  })

  it('throws when no decision table has the requested decisionId', async () => {
    await expect(new DecisionTableViewer(container, simulation, 'Decision_Missing').show('<xml/>')).rejects.toThrow('No decision table view found')
  })

  it('destroys the dmn-js viewer', () => {
    new DecisionTableViewer(container, simulation).destroy()

    expect(viewer.destroy).toHaveBeenCalledOnce()
  })
})

describe('DecisionTableNotation', () => {
  beforeEach(() => {
    viewer.importXML.mockResolvedValue(undefined)
    viewer.getViews.mockReturnValue([FIRST_TABLE, SECOND_TABLE])
    viewer.open.mockResolvedValue(undefined)
    MockDmnViewer.mockImplementation(function () { return viewer })
  })

  it('identifies itself as DMN', () => {
    expect(new DecisionTableNotation(DecisionSimulation.pair().tile).kind).toBe('DMN')
  })

  it('creates viewers that open its decision', async () => {
    const tableViewer = await new DecisionTableNotation(DecisionSimulation.pair().tile, 'Decision_Second').createViewer(document.createElement('div'))
    await tableViewer.show('<xml/>')

    expect(viewer.open).toHaveBeenCalledWith(SECOND_TABLE)
  })

  it('creates viewers in its theme', async () => {
    await new DecisionTableNotation(DecisionSimulation.pair().tile, undefined, new DiagramTheme('dark')).createViewer(document.createElement('div'))

    expect(MockDmnViewer.mock.lastCall![0].drd.drdRenderer).toEqual(new DiagramTheme('dark').rendererColors())
  })
})
