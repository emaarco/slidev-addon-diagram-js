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

import DmnSimulationModule from '@emaarco/dmn-js-simulation'
import { DecisionSimulation, type DecisionSimulations } from '../../../src/dmn/DecisionSimulation'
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
  let drdCanvas: Record<'resized' | 'viewbox' | 'zoom' | 'scrollToElement', ReturnType<typeof vi.fn>>
  let drdElements: { id: string, width?: number, height?: number }[]
  let drdGraphics: SVGGElement
  let select: ReturnType<typeof vi.fn>
  let viewerListeners: Map<string, (() => void)[]>
  let viewChanged: () => void
  let selected: unknown[]

  // A dmn-js viewer of one view, with its own event bus.
  function viewerOf(view: 'drd' | 'table') {
    const services: Record<string, unknown> = {
      canvas: view === 'drd' ? drdCanvas : undefined,
      selection: { get: () => selected, select },
      elementRegistry: { get: (id: string) => drdElements.find(element => element.id === id), getGraphics: () => drdGraphics },
      eventBus: {
        on: (event: string, listener: () => void) => viewerListeners.set(event, [...(viewerListeners.get(event) ?? []), listener]),
        off: (event: string, listener: () => void) => viewerListeners.set(event, (viewerListeners.get(event) ?? []).filter(l => l !== listener)),
      },
    }
    return { get: (name: string) => services[name] }
  }

  function fireOnViewer(event: string, payload?: unknown) {
    viewerListeners.get(event)?.forEach(listener => (listener as (payload?: unknown) => void)(payload))
  }

  beforeEach(() => {
    canvas = document.createElement('div')
    propertiesPanel = document.createElement('div')
    drdCanvas = { resized: vi.fn(), viewbox: vi.fn(), zoom: vi.fn(() => 0.8), scrollToElement: vi.fn() }
    drdElements = []
    drdGraphics = document.createElementNS('http://www.w3.org/2000/svg', 'g')
    select = vi.fn()
    viewerListeners = new Map()
    selected = []
    modeler.importXML.mockResolvedValue(undefined)
    modeler.saveXML.mockResolvedValue({ xml: '<definitions id="saved"/>' })
    modeler.getActiveViewer.mockReturnValue(viewerOf('drd'))
    modeler.getActiveView.mockReturnValue(DRD_VIEW)
    modeler.getViews.mockReturnValue([DRD_VIEW, TABLE_VIEW, OTHER_TABLE_VIEW])
    modeler.getDefinitions.mockReturnValue({ id: 'Definitions_1', name: 'Dinner', dmnDI: {} })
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

  it('opens a file without a diagram (no DMNDI) on its first table', async () => {
    modeler.getDefinitions.mockReturnValue({ id: 'Definitions_1' })

    const session = await DmnModelerSession.open('<xml/>', { canvas })

    expect(modeler.open).toHaveBeenCalledWith(TABLE_VIEW)
    modeler.getActiveView.mockReturnValue(TABLE_VIEW)
    expect(session.canGoBack()).toBe(false)
  })

  describe('drill-down', () => {
    beforeEach(() => {
      modeler.open.mockImplementation(async (view: unknown) => { modeler.getActiveView.mockReturnValue(view) })
    })

    it('offers the way back from a table to the DRD, not on the DRD itself', async () => {
      const session = await DmnModelerSession.open('<xml/>', { canvas })
      expect(session.canGoBack()).toBe(false)

      modeler.getActiveView.mockReturnValue(TABLE_VIEW)
      expect(session.canGoBack()).toBe(true)
    })

    it('goes back to the DRD with the decision it came from selected', async () => {
      drdElements = [{ id: 'Dish' }]
      const session = await DmnModelerSession.open('<xml/>', { canvas }, { opensTable: true })

      await session.goBack()

      expect(modeler.open).toHaveBeenLastCalledWith(DRD_VIEW)
      expect(select).toHaveBeenCalledWith(drdElements[0])
    })
  })

  it('locates the definitions and the selection on the DRD, the decision on its table', async () => {
    const session = await DmnModelerSession.open('<xml/>', { canvas })

    expect(session.location()).toEqual([{ id: 'Definitions_1', label: 'Dinner' }])
    selected = [{ id: 'Season', type: 'dmn:InputData', businessObject: { name: 'Season' } }]
    expect(session.location()).toEqual([{ id: 'Definitions_1', label: 'Dinner' }, { id: 'Season', label: 'Season' }])

    modeler.getActiveView.mockReturnValue(TABLE_VIEW)
    expect(session.location()).toEqual([{ id: 'Dish', label: 'Dish' }])
  })

  it('zooms the DRD, and a table by its font from 100 %, which Fit restores', async () => {
    const session = await DmnModelerSession.open('<xml/>', { canvas })
    expect(session.zoom()).toBe(0.8)
    const changes: string[] = []
    session.onChange(change => changes.push(change))

    modeler.getActiveView.mockReturnValue(TABLE_VIEW)
    modeler.getActiveViewer.mockReturnValue(viewerOf('table'))
    expect(session.zoom()).toBe(1)

    session.zoomTo(1.5)
    expect(session.zoom()).toBe(1.5)
    expect(canvas.style.getPropertyValue('--dmn-table-zoom')).toBe('1.5')
    expect(changes).toEqual(['zoom'])

    session.fit()
    expect(session.zoom()).toBe(1)
  })

  it('keeps a table\'s zoom when the islands on the left change (the outline opens)', async () => {
    const session = await DmnModelerSession.open('<xml/>', { canvas })
    modeler.getActiveView.mockReturnValue(TABLE_VIEW)
    modeler.getActiveViewer.mockReturnValue(viewerOf('table'))
    session.zoomTo(1.5)

    session.setLeftInset(280)

    expect(session.zoom()).toBe(1.5)
  })

  it('has no zoom on a literal expression', async () => {
    const session = await DmnModelerSession.open('<xml/>', { canvas })

    modeler.getActiveView.mockReturnValue({ type: 'literalExpression', element: { id: 'Literal' } })
    modeler.getActiveViewer.mockReturnValue(viewerOf('table'))

    expect(session.zoom()).toBeNull()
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

  it('keeps an open table\'s annotations column narrow until a rule has an annotation', async () => {
    const rule: { id: string, description?: string } = { id: 'Rule_a' }
    modeler.getDefinitions.mockReturnValue({
      id: 'Definitions_1',
      drgElement: [{ id: 'Dish', $type: 'dmn:Decision', decisionLogic: { $type: 'dmn:DecisionTable', rule: [rule] } }],
    })
    modeler.getActiveView.mockReturnValue(TABLE_VIEW)
    modeler.getActiveViewer.mockReturnValue(viewerOf('table'))
    await DmnModelerSession.open('<xml/>', { canvas })
    expect(canvas.classList).toContain('decision-table-without-annotations')

    rule.description = 'Weekends only'
    fireOnViewer('commandStack.changed')

    expect(canvas.classList).not.toContain('decision-table-without-annotations')
  })

  it('marks the table a view change opens by its own annotations', async () => {
    modeler.getDefinitions.mockReturnValue({
      id: 'Definitions_1',
      drgElement: [
        { id: 'Dish', $type: 'dmn:Decision', decisionLogic: { $type: 'dmn:DecisionTable', rule: [{ id: 'Rule_a' }] } },
        { id: 'Beverages', $type: 'dmn:Decision', decisionLogic: { $type: 'dmn:DecisionTable', rule: [{ id: 'Rule_b', description: 'Ask first' }] } },
      ],
    })
    await DmnModelerSession.open('<xml/>', { canvas })

    modeler.getActiveView.mockReturnValue(TABLE_VIEW)
    viewChanged()
    expect(canvas.classList).toContain('decision-table-without-annotations')

    modeler.getActiveView.mockReturnValue(OTHER_TABLE_VIEW)
    viewChanged()
    expect(canvas.classList).not.toContain('decision-table-without-annotations')
  })

  describe('Simulate', () => {
    let simulations: DecisionSimulations

    beforeEach(() => {
      simulations = DecisionSimulation.pair()
      modeler.off = vi.fn()
    })

    it('offers no mode switch: Simulate runs over Model', async () => {
      const session = await DmnModelerSession.open('<xml/>', { canvas }, { simulations })

      expect(session.modes).toBeUndefined()
      expect(session.mode).toBeUndefined()
    })

    it('adds the library to the DRD after the engine\'s modules and to the tables, its options for every view', async () => {
      await DmnModelerSession.open('<xml/>', { canvas, propertiesPanel }, { engine: 'camunda', simulations })

      expect(modelerConfig().drd.additionalModules).toEqual(['CAMUNDA_MODULE', DmnSimulationModule.decisionRequirementsDiagram])
      expect(modelerConfig().decisionTable).toEqual({ additionalModules: [DmnSimulationModule.decisionTable] })
      expect(modelerConfig().common.dmnSimulation).toMatchObject({ active: false, layout: 'inline', evaluateOn: 'input' })
    })

    it('opens with the simulation on when the tile\'s is on', async () => {
      await DmnModelerSession.open('<xml/>', { canvas }, { simulations: DecisionSimulation.pair(true) })

      expect(modelerConfig().common.dmnSimulation.active).toBe(true)
    })

    it('hands the modeler to the workspace\'s simulation, and takes it back when destroyed', async () => {
      const attach = vi.spyOn(simulations.workspace, 'attach')
      const detach = vi.spyOn(simulations.workspace, 'detach')
      const session = await DmnModelerSession.open('<xml/>', { canvas }, { simulations })
      expect(attach).toHaveBeenCalledWith(modeler)

      session.destroy()

      expect(detach).toHaveBeenCalledWith(modeler)
      expect(modeler.destroy).toHaveBeenCalled()
    })

    it('leaves dmn-js\' own config alone without a simulation', async () => {
      await DmnModelerSession.open('<xml/>', { canvas })

      expect(modelerConfig().common).toBeUndefined()
      expect(modelerConfig().decisionTable).toBeUndefined()
    })
  })

  describe('outline', () => {
    const DEFINITIONS = {
      id: 'Definitions_1',
      name: 'Dinner',
      dmnDI: {},
      drgElement: [
        { id: 'Dish', name: 'Dish', $type: 'dmn:Decision' },
        { id: 'Season', name: 'Season', $type: 'dmn:InputData' },
        { id: 'Beverages', $type: 'dmn:Decision' },
        { id: 'Cookbook', name: 'Cookbook', $type: 'dmn:KnowledgeSource' },
        { id: 'Text', $type: 'dmn:TextAnnotation' },
      ],
    }

    beforeEach(() => {
      modeler.getDefinitions.mockReturnValue(DEFINITIONS)
      modeler.open.mockImplementation(async (view: unknown) => { modeler.getActiveView.mockReturnValue(view) })
    })

    it('lists the elements of the requirement diagram by kind, decisions first', async () => {
      const session = await DmnModelerSession.open('<xml/>', { canvas })

      expect(session.outline()).toEqual([
        { id: 'Dish', label: 'Dish', group: 'Decisions' },
        { id: 'Beverages', label: 'Beverages', group: 'Decisions' },
        { id: 'Season', label: 'Season', group: 'Input data' },
        { id: 'Cookbook', label: 'Cookbook', group: 'Knowledge sources' },
      ])
    })

    it('lists the rules of an open table first', async () => {
      modeler.getDefinitions.mockReturnValue({
        ...DEFINITIONS,
        drgElement: [{ id: 'Dish', name: 'Dish', $type: 'dmn:Decision', decisionLogic: { $type: 'dmn:DecisionTable', rule: [{ id: 'Rule_a' }, { id: 'Rule_b' }] } }],
      })
      const session = await DmnModelerSession.open('<xml/>', { canvas }, { opensTable: true })

      expect(session.outline()).toEqual([
        { id: 'Rule_a', label: 'Rule 1', group: 'Rules' },
        { id: 'Rule_b', label: 'Rule 2', group: 'Rules' },
        { id: 'Dish', label: 'Dish', group: 'Decisions' },
      ])
    })

    it('opens a rule\'s table and puts the rule in the location', async () => {
      modeler.getDefinitions.mockReturnValue({
        ...DEFINITIONS,
        drgElement: [{ id: 'Dish', name: 'Dish', $type: 'dmn:Decision', decisionLogic: { $type: 'dmn:DecisionTable', rule: [{ id: 'Rule_a' }, { id: 'Rule_b' }] } }],
      })
      const session = await DmnModelerSession.open('<xml/>', { canvas })

      await session.reveal('Rule_b')

      expect(modeler.open).toHaveBeenLastCalledWith(TABLE_VIEW)
      expect(session.location()).toEqual([{ id: 'Dish', label: 'Dish' }, { id: 'Rule_b', label: 'Rule 2' }])
      expect(session.currentId()).toBe('Rule_b')
    })

    it('selects and scrolls to an element on the DRD, clear of the islands on the left', async () => {
      drdElements = [{ id: 'Season' }]
      const session = await DmnModelerSession.open('<xml/>', { canvas })
      session.setLeftInset(300)

      await session.reveal('Season')

      expect(select).toHaveBeenCalledWith(drdElements[0])
      expect(drdCanvas.scrollToElement).toHaveBeenCalledWith(drdElements[0], { top: 80, bottom: 80, left: 380, right: 80 })
      expect(modeler.open).not.toHaveBeenCalled()
    })

    it('opens a decision\'s table from a table, and shows anything else on the DRD', async () => {
      drdElements = [{ id: 'Season' }]
      const session = await DmnModelerSession.open('<xml/>', { canvas }, { opensTable: true })
      modeler.open.mockClear()

      await session.reveal('Beverages')
      expect(modeler.open).toHaveBeenLastCalledWith(OTHER_TABLE_VIEW)
      expect(session.currentId()).toBe('Beverages')

      modeler.getActiveViewer.mockReturnValue(viewerOf('drd'))
      await session.reveal('Season')
      expect(modeler.open).toHaveBeenLastCalledWith(DRD_VIEW)
      expect(select).toHaveBeenCalledWith(drdElements[0])
    })

    it('drills into a decision\'s table from the DRD', async () => {
      drdElements = [{ id: 'Dish' }]
      const session = await DmnModelerSession.open('<xml/>', { canvas })

      await session.reveal('Dish')

      expect(modeler.open).toHaveBeenCalledWith(TABLE_VIEW)
      expect(select).not.toHaveBeenCalled()
    })

    it('rings the hovered element on the DRD only', async () => {
      drdElements = [{ id: 'Season', width: 125, height: 45 }]
      const session = await DmnModelerSession.open('<xml/>', { canvas })

      session.hint('Season')
      expect(drdGraphics.querySelector('.workspace-hint-ring')).not.toBeNull()
      session.hint(null)
      expect(drdGraphics.querySelector('.workspace-hint-ring')).toBeNull()

      modeler.getActiveView.mockReturnValue(TABLE_VIEW)
      session.hint('Season')
      expect(drdGraphics.querySelector('.workspace-hint-ring')).toBeNull()
    })

    it('has no image to export on a table', async () => {
      const session = await DmnModelerSession.open('<xml/>', { canvas }, { opensTable: true })

      await expect(session.exportSvg()).resolves.toBeNull()
    })
  })
})
