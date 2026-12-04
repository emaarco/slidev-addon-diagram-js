import { describe, it, expect, vi, beforeEach } from 'vitest'

const { MockDmnModeler, modeler } = vi.hoisted(() => ({
  MockDmnModeler: vi.fn(),
  modeler: {
    importXML: vi.fn(),
    saveXML: vi.fn(),
    getActiveViewer: vi.fn(),
    getActiveView: vi.fn(),
    getViews: vi.fn(),
    getDefinitions: vi.fn(),
    open: vi.fn(),
    on: vi.fn(),
    destroy: vi.fn(),
  },
}))

vi.mock('dmn-js/lib/Modeler', () => ({ default: MockDmnModeler }))
vi.mock('../../../src/dmn/engines/camunda', () => ({
  camundaEngine: { drdModules: ['CAMUNDA_MODULE'], moddleExtensions: { camunda: { name: 'Camunda' } } },
}))

import { DmnModelerSession } from '../../../src/dmn/DmnModelerSession'
import { DiagramTheme } from '../../../src/shared/lib/DiagramTheme'

const DRD_VIEW = { type: 'drd', element: { id: 'Definitions_1' } }
const TABLE_VIEW = { type: 'decisionTable', element: { id: 'Dish', name: 'Dish' } }
const OTHER_TABLE_VIEW = { type: 'decisionTable', element: { id: 'Beverages', name: 'Beverages' } }

function modelerConfig(): any {
  return MockDmnModeler.mock.calls[0][0]
}

describe('DmnModelerSession', () => {
  let canvas: HTMLDivElement
  let propertiesPanel: HTMLDivElement
  let drdCanvas: { resized: ReturnType<typeof vi.fn>, viewbox: ReturnType<typeof vi.fn>, zoom: ReturnType<typeof vi.fn> }
  let viewerListeners: Map<string, (() => void)[]>
  let viewChanged: () => void
  let selected: unknown[]

  // A dmn-js viewer of one view, with its own event bus.
  function viewerOf(view: 'drd' | 'table') {
    const services: Record<string, unknown> = {
      canvas: view === 'drd' ? drdCanvas : undefined,
      selection: { get: () => selected },
      eventBus: { on: (event: string, listener: () => void) => viewerListeners.set(event, [...(viewerListeners.get(event) ?? []), listener]) },
    }
    return { get: (name: string) => services[name] }
  }

  function fireOnViewer(event: string) {
    viewerListeners.get(event)?.forEach(listener => listener())
  }

  beforeEach(() => {
    canvas = document.createElement('div')
    propertiesPanel = document.createElement('div')
    drdCanvas = { resized: vi.fn(), viewbox: vi.fn(), zoom: vi.fn(() => 0.8) }
    viewerListeners = new Map()
    selected = []
    modeler.importXML.mockResolvedValue(undefined)
    modeler.saveXML.mockResolvedValue({ xml: '<definitions id="saved"/>' })
    modeler.getActiveViewer.mockReturnValue(viewerOf('drd'))
    modeler.getActiveView.mockReturnValue(DRD_VIEW)
    modeler.getViews.mockReturnValue([DRD_VIEW, TABLE_VIEW, OTHER_TABLE_VIEW])
    modeler.getDefinitions.mockReturnValue({ id: 'Definitions_1', name: 'Dinner' })
    modeler.open.mockResolvedValue(undefined)
    modeler.on.mockImplementation((event: string, listener: () => void) => { if (event === 'views.changed') viewChanged = listener })
    MockDmnModeler.mockImplementation(function () { return modeler })
  })

  it('creates a plain modeler in the canvas container without an engine', async () => {
    await DmnModelerSession.open('<xml/>', { canvas })

    expect(modelerConfig()).toEqual({ container: canvas, drd: { drdRenderer: {} } })
  })

  it('nests the engine modules and properties panel under the drd key', async () => {
    await DmnModelerSession.open('<xml/>', { canvas, propertiesPanel }, { engine: 'camunda' })

    expect(modelerConfig().container).toBe(canvas)
    expect(modelerConfig().drd).toEqual({
      drdRenderer: {},
      additionalModules: ['CAMUNDA_MODULE'],
      propertiesPanel: { parent: propertiesPanel },
    })
  })

  it('draws the requirement diagram in the dark theme', async () => {
    await DmnModelerSession.open('<xml/>', { canvas }, {}, new DiagramTheme('dark'))

    expect(modelerConfig().drd.drdRenderer).toEqual(new DiagramTheme('dark').rendererColors())
  })

  it('registers the engine moddle extensions at the top level', async () => {
    await DmnModelerSession.open('<xml/>', { canvas, propertiesPanel }, { engine: 'camunda' })

    expect(modelerConfig().moddleExtensions).toEqual({ camunda: { name: 'Camunda' } })
    expect(modelerConfig().drd.moddleExtensions).toBeUndefined()
  })

  it('imports the source', async () => {
    await DmnModelerSession.open('<definitions id="source"/>', { canvas })

    expect(modeler.importXML).toHaveBeenCalledWith('<definitions id="source"/>')
  })

  it('fits the active DRD at native scale after import', async () => {
    drdCanvas.viewbox.mockImplementation((box?: unknown) => box ? undefined : {
      inner: { x: 0, y: 0, width: 100, height: 100 },
      outer: { width: 1000, height: 1000 },
    })

    await DmnModelerSession.open('<xml/>', { canvas })

    expect(drdCanvas.resized).toHaveBeenCalled()
    expect(drdCanvas.viewbox).toHaveBeenLastCalledWith({ x: -450, y: -450, width: 1000, height: 1000 })
  })

  it('opens even when no DRD is active', async () => {
    modeler.getActiveViewer.mockReturnValue(undefined)
    modeler.getActiveView.mockReturnValue(undefined)

    await expect(DmnModelerSession.open('<xml/>', { canvas })).resolves.toBeInstanceOf(DmnModelerSession)
  })

  it('propagates an import failure', async () => {
    modeler.importXML.mockRejectedValue(new Error('broken XML'))

    await expect(DmnModelerSession.open('<xml/>', { canvas })).rejects.toThrow('broken XML')
  })

  it('destroys the modeler when the import fails', async () => {
    modeler.importXML.mockRejectedValue(new Error('broken XML'))

    await DmnModelerSession.open('<xml/>', { canvas }).catch(() => {})

    expect(modeler.destroy).toHaveBeenCalledOnce()
  })

  it('reports no changes when the model serialises as it did after import', async () => {
    const session = await DmnModelerSession.open('<xml/>', { canvas })

    await expect(session.exportChanges()).resolves.toBeNull()
    expect(modeler.saveXML).toHaveBeenCalledWith({ format: true })
  })

  it('exports the formatted XML once the model changed', async () => {
    const session = await DmnModelerSession.open('<xml/>', { canvas })
    modeler.saveXML.mockResolvedValue({ xml: '<definitions id="edited"/>' })

    await expect(session.exportChanges()).resolves.toBe('<definitions id="edited"/>')
  })

  it('tells the active canvas about a resize', async () => {
    const session = await DmnModelerSession.open('<xml/>', { canvas })
    drdCanvas.resized.mockClear()

    session.resized()

    expect(drdCanvas.resized).toHaveBeenCalledOnce()
  })

  it('ignores a resize without an active viewer', async () => {
    const session = await DmnModelerSession.open('<xml/>', { canvas })
    modeler.getActiveViewer.mockReturnValue(undefined)
    modeler.getActiveView.mockReturnValue(undefined)

    expect(() => session.resized()).not.toThrow()
  })

  it('destroys the modeler', async () => {
    const session = await DmnModelerSession.open('<xml/>', { canvas })

    session.destroy()

    expect(modeler.destroy).toHaveBeenCalledOnce()
  })

  it('opens on the table of `decisionId`, or the first table, when asked to', async () => {
    await DmnModelerSession.open('<xml/>', { canvas }, { opensTable: true, decisionId: 'Beverages' })
    expect(modeler.open).toHaveBeenLastCalledWith(OTHER_TABLE_VIEW)

    await DmnModelerSession.open('<xml/>', { canvas }, { opensTable: true })
    expect(modeler.open).toHaveBeenLastCalledWith(TABLE_VIEW)
  })

  it('stays on the DRD by default', async () => {
    await DmnModelerSession.open('<xml/>', { canvas })

    expect(modeler.open).not.toHaveBeenCalled()
  })

  it('locates the definitions and the selection on the DRD, the decision on its table', async () => {
    const session = await DmnModelerSession.open('<xml/>', { canvas })

    expect(session.location()).toEqual([{ id: 'Definitions_1', label: 'Dinner' }])
    selected = [{ id: 'Season', type: 'dmn:InputData', businessObject: { name: 'Season' } }]
    expect(session.location()).toEqual([{ id: 'Definitions_1', label: 'Dinner' }, { id: 'Season', label: 'Season' }])

    modeler.getActiveView.mockReturnValue(TABLE_VIEW)
    expect(session.location()).toEqual([{ id: 'Dish', label: 'Dish' }])
  })

  it('zooms the DRD and has no zoom on a table', async () => {
    const session = await DmnModelerSession.open('<xml/>', { canvas })
    expect(session.zoom()).toBe(0.8)

    modeler.getActiveView.mockReturnValue(TABLE_VIEW)
    modeler.getActiveViewer.mockReturnValue(viewerOf('table'))

    expect(session.zoom()).toBeNull()
    expect(() => session.fit()).not.toThrow()
  })

  it('reports edits and the view change, also from the viewer of a view opened later', async () => {
    const session = await DmnModelerSession.open('<xml/>', { canvas })
    const changes: string[] = []
    session.onChange(change => changes.push(change))

    fireOnViewer('commandStack.changed')
    viewerListeners = new Map()
    modeler.getActiveView.mockReturnValue(TABLE_VIEW)
    modeler.getActiveViewer.mockReturnValue(viewerOf('table'))
    viewChanged()
    fireOnViewer('commandStack.changed')

    expect(changes).toEqual(['model', 'view', 'model'])
  })
})
