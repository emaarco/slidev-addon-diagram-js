import { describe, it, expect, vi, beforeEach } from 'vitest'

const { MockDmnViewer, viewer, canvas } = vi.hoisted(() => {
  const canvas = { resized: vi.fn(), viewbox: vi.fn() }
  return {
    MockDmnViewer: vi.fn(),
    canvas,
    viewer: {
      importXML: vi.fn(),
      getViews: vi.fn(),
      open: vi.fn(),
      getActiveViewer: vi.fn(),
      on: vi.fn(),
      off: vi.fn(),
      destroy: vi.fn(),
    },
  }
})

vi.mock('dmn-js/lib/Viewer', () => ({ default: MockDmnViewer }))

import DmnSimulationModule from '@emaarco/dmn-js-simulation'
import { DecisionSimulation } from '../../../src/dmn/DecisionSimulation'
import { DrdLiveViewer } from '../../../src/dmn/DrdLiveViewer'
import { DiagramTheme } from '../../../src/shared/lib/DiagramTheme'

const DRD_VIEW = { type: 'drd' }

describe('DrdLiveViewer', () => {
  let container: HTMLDivElement
  let simulation: DecisionSimulation

  beforeEach(() => {
    container = document.createElement('div')
    simulation = DecisionSimulation.pair().tile
    viewer.importXML.mockResolvedValue(undefined)
    viewer.open.mockResolvedValue(undefined)
    viewer.getViews.mockReturnValue([DRD_VIEW])
    viewer.getActiveViewer.mockReturnValue({ get: (name: string) => (name === 'canvas' ? canvas : null) })
    canvas.viewbox.mockImplementation((box?: unknown) => box ? undefined : {
      inner: { x: 0, y: 0, width: 100, height: 100 },
      outer: { width: 1000, height: 1000 },
    })
    MockDmnViewer.mockImplementation(function () { return viewer })
  })

  it('draws a plain DRD without a simulation', () => {
    new DrdLiveViewer(container, new DiagramTheme('dark'))

    expect(MockDmnViewer).toHaveBeenCalledWith({ container, drd: { drdRenderer: new DiagramTheme('dark').rendererColors() }, common: {} })
  })

  it('adds the library to the DRD with the tile\'s options', () => {
    new DrdLiveViewer(container, new DiagramTheme(), simulation)

    expect(MockDmnViewer.mock.lastCall![0].drd.additionalModules).toEqual([DmnSimulationModule.decisionRequirementsDiagram])
    expect(MockDmnViewer.mock.lastCall![0].common.dmnSimulation).toMatchObject({ active: false, badgeLabel: 'named', badgeAlign: 'center' })
  })

  it('opens the DRD and hands it to the simulation, which it takes back when destroyed', async () => {
    const attach = vi.spyOn(simulation, 'attach').mockImplementation(() => {})
    const detach = vi.spyOn(simulation, 'detach').mockImplementation(() => {})
    const drdViewer = new DrdLiveViewer(container, new DiagramTheme(), simulation)

    await drdViewer.show('<definitions/>')
    expect(viewer.open).toHaveBeenCalledWith(DRD_VIEW)
    expect(attach).toHaveBeenCalledWith(viewer)

    drdViewer.destroy()
    expect(detach).toHaveBeenCalledWith(viewer)
    expect(viewer.destroy).toHaveBeenCalled()
  })

  it('never hands a viewer destroyed while it imported to the simulation', async () => {
    const attach = vi.spyOn(simulation, 'attach').mockImplementation(() => {})
    let finishImport: () => void = () => {}
    viewer.importXML.mockReturnValue(new Promise<void>((resolve) => { finishImport = resolve }))
    const drdViewer = new DrdLiveViewer(container, new DiagramTheme(), simulation)

    const shown = drdViewer.show('<definitions/>')
    drdViewer.destroy()
    finishImport()
    await shown

    expect(attach).not.toHaveBeenCalled()
  })

  it('fits the DRD at native size above the tile\'s bottom row', () => {
    new DrdLiveViewer(container).fit(200)

    expect(canvas.resized).toHaveBeenCalled()
    // 1000 × 800 free above the row: the 100 × 100 diagram stays at its size, centred in that room.
    expect(canvas.viewbox).toHaveBeenLastCalledWith({ x: -450, y: -350, width: 1000, height: 1000 })
  })
})
