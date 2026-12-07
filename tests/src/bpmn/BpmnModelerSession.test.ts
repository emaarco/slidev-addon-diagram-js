import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, shallowRef } from 'vue'

vi.mock('bpmn-js/lib/Modeler', async () => ({ default: (await import('./fakeBpmnJs')).FakeBpmnModeler }))
vi.mock('bpmn-js-token-simulation', () => ({ default: 'token-simulation-modeler' }))
vi.mock('@emaarco/bpmn-js-data-simulation', async importOriginal => ({
  ...await importOriginal<object>(),
  default: 'data-simulation',
  PathSimulationModule: 'path-simulation',
}))
vi.mock('../../../src/bpmn/engines/zeebe', () => ({
  zeebeEngine: { additionalModules: ['zeebe-module-a', 'zeebe-module-b'], moddleExtensions: { zeebe: { name: 'zeebe' } }, supportsTransactionBoundaries: false },
}))
vi.mock('../../../src/bpmn/engines/camunda7', () => ({
  camunda7Engine: { additionalModules: ['camunda7-module'], moddleExtensions: { camunda: { name: 'camunda' } }, supportsTransactionBoundaries: true },
}))

import { type BpmnModelerOptions, BpmnModelerSession } from '../../../src/bpmn/BpmnModelerSession'
import { TokenSimulation } from '../../../src/bpmn/TokenSimulation'
import { DiagramTheme } from '../../../src/shared/lib/DiagramTheme'
import { accentScopeColorsModule } from '../../../src/bpmn/tokenSimulationViewerModules'
import { bpmnJs, SMALL_DIAGRAM } from './fakeBpmnJs'
import { fakeDataSimulationServices, fakeScenarioData } from './fakeScenarioData'

const SOURCE = '<definitions>imported</definitions>'
const DEFAULT_OPTIONS: BpmnModelerOptions = { tokenSimulation: false, transactionBoundaries: false }

describe('BpmnModelerSession', () => {
  const canvas = document.createElement('div')
  const propertiesPanel = document.createElement('div')

  function open(options: Partial<BpmnModelerOptions> = {}) {
    const containers = options.engine ? { canvas, propertiesPanel } : { canvas }
    return BpmnModelerSession.open(SOURCE, containers, { ...DEFAULT_OPTIONS, ...options })
  }

  beforeEach(() => bpmnJs.reset())

  describe('modeler configuration', () => {
    it('passes only the canvas container without engine and token simulation', async () => {
      await open()

      expect(bpmnJs.lastModeler().options).toEqual({ container: canvas, bpmnRenderer: {} })
    })

    it('wires the Zeebe modules, moddle and properties panel for engine="zeebe"', async () => {
      await open({ engine: 'zeebe' })

      expect(bpmnJs.lastModeler().options).toEqual({
        container: canvas,
        bpmnRenderer: {},
        propertiesPanel: { parent: propertiesPanel },
        moddleExtensions: { zeebe: { name: 'zeebe' } },
        additionalModules: ['zeebe-module-a', 'zeebe-module-b'],
      })
    })

    it('wires the Camunda 7 modules, moddle and properties panel for engine="camunda7"', async () => {
      await open({ engine: 'camunda7' })

      expect(bpmnJs.lastModeler().options).toEqual({
        container: canvas,
        bpmnRenderer: {},
        propertiesPanel: { parent: propertiesPanel },
        moddleExtensions: { camunda: { name: 'camunda' } },
        additionalModules: ['camunda7-module'],
      })
    })

    it('leaves out the properties panel when given no container for it', async () => {
      await BpmnModelerSession.open(SOURCE, { canvas }, { ...DEFAULT_OPTIONS, engine: 'zeebe' })

      expect(bpmnJs.lastModeler().options.propertiesPanel).toBeUndefined()
      expect(bpmnJs.lastModeler().options.moddleExtensions).toEqual({ zeebe: { name: 'zeebe' } })
    })

    it('adds the token simulation modeler module', async () => {
      await open({ tokenSimulation: true })

      expect(bpmnJs.lastModeler().options).toEqual({
        container: canvas,
        bpmnRenderer: {},
        additionalModules: ['token-simulation-modeler', accentScopeColorsModule],
      })
    })

    it('draws the diagram in the dark theme', async () => {
      await BpmnModelerSession.open(SOURCE, { canvas }, DEFAULT_OPTIONS, new DiagramTheme('dark'))

      expect(bpmnJs.lastModeler().options.bpmnRenderer).toEqual(new DiagramTheme('dark').rendererColors())
    })

    it('puts the token simulation after the engine modules', async () => {
      await open({ engine: 'zeebe', tokenSimulation: true })

      expect(bpmnJs.lastModeler().options.additionalModules)
        .toEqual(['zeebe-module-a', 'zeebe-module-b', 'token-simulation-modeler', accentScopeColorsModule])
    })

    it('adds the data simulation with the engine\'s moddle and the tile\'s scenarios to the token simulation', async () => {
      const scenarios = { scenarios: [{ id: 'small-order' }] }
      bpmnJs.services = fakeDataSimulationServices()
      const data = fakeScenarioData(scenarios)

      await open({ tokenSimulation: true, dataSimulation: { engine: 'camunda7', data } })

      expect(data.load).toHaveBeenCalled()
      expect(bpmnJs.lastModeler().options).toEqual({
        container: canvas,
        bpmnRenderer: {},
        additionalModules: ['token-simulation-modeler', accentScopeColorsModule, 'data-simulation'],
        dataSimulation: { engine: 'camunda7', scenarios },
        moddleExtensions: { camunda: { name: 'camunda' } },
      })
    })

    it('leaves the data simulation out without the token simulation', async () => {
      const data = fakeScenarioData()

      await open({ dataSimulation: { engine: 'zeebe', data } })

      expect(bpmnJs.lastModeler().options.additionalModules).toBeUndefined()
      expect(data.load).not.toHaveBeenCalled()
      expect(data.attach).not.toHaveBeenCalled()
    })
  })

  it('imports the source and fits it to the canvas', async () => {
    await open()

    const modeler = bpmnJs.lastModeler()
    expect(modeler.importXML).toHaveBeenCalledWith(SOURCE)
    expect(modeler.canvas.resized).toHaveBeenCalled()
    expect(modeler.fittedViewbox()).toBeDefined()
  })

  it('fits no further than the max scale', async () => {
    bpmnJs.viewbox = SMALL_DIAGRAM

    await open({ maxScale: 1 })

    expect(bpmnJs.lastModeler().fittedViewbox()).toMatchObject({ width: 800, height: 500 })
  })

  it('rejects when the source cannot be imported', async () => {
    bpmnJs.importError = new Error('invalid XML')

    await expect(open()).rejects.toThrow('invalid XML')
  })

  it('destroys the modeler when the source cannot be imported', async () => {
    bpmnJs.importError = new Error('invalid XML')

    await open().catch(() => {})

    expect(bpmnJs.lastModeler().destroy).toHaveBeenCalledOnce()
  })

  describe('transaction boundaries', () => {
    it('shows them with engine="camunda7" and offers them as the Boundaries overlay', async () => {
      const session = await open({ engine: 'camunda7', transactionBoundaries: true })

      expect(bpmnJs.lastModeler().transactionBoundaries.show).toHaveBeenCalledOnce()
      expect(session.overlay?.label).toBe('Boundaries')
      expect(session.overlay?.isShown()).toBe(true)
    })

    it('hides and shows them again through the overlay', async () => {
      const session = await open({ engine: 'camunda7', transactionBoundaries: true })
      const { transactionBoundaries } = bpmnJs.lastModeler()

      session.overlay!.setShown(false)
      expect(transactionBoundaries.hide).toHaveBeenCalledOnce()
      expect(session.overlay!.isShown()).toBe(false)

      session.overlay!.setShown(true)
      expect(transactionBoundaries.show).toHaveBeenCalledTimes(2)
    })

    it('does not show them unless enabled', async () => {
      const session = await open({ engine: 'camunda7' })

      expect(bpmnJs.lastModeler().transactionBoundaries.show).not.toHaveBeenCalled()
      expect(session.overlay).toBeUndefined()
    })

    it.each([['zeebe' as const], [undefined]])('warns and skips them with engine=%s', async (engine) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

      const session = await open({ engine, transactionBoundaries: true })

      expect(bpmnJs.lastModeler().transactionBoundaries.show).not.toHaveBeenCalled()
      expect(session.overlay).toBeUndefined()
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('transactionBoundaries requires engine="camunda7"'))
    })
  })

  describe('modes', () => {
    it('offers Model only without a simulation', async () => {
      const session = await open()

      expect(session.modes).toEqual(['model'])
      expect(session.mode()).toBe('model')
    })

    it('offers Path with the path simulation; the token simulation is no mode', async () => {
      const pathSimulation = { engine: 'zeebe' as const, onTarget: vi.fn(), onModelChanged: vi.fn() }

      expect((await open({ tokenSimulation: true })).modes).toEqual(['model'])
      expect((await open({ tokenSimulation: true, pathSimulation })).modes).toEqual(['model', 'path'])
    })

    it('ignores a mode it does not offer', async () => {
      const session = await open({ tokenSimulation: true })

      session.setMode('simulate')

      expect(session.mode()).toBe('model')
      expect(bpmnJs.lastModeler().toggleMode.toggleMode).not.toHaveBeenCalled()
    })
  })

  describe('token simulation', () => {
    it('hands the modeler\'s simulation to the workspace\'s controls until it is destroyed', async () => {
      const simulations = { tile: new TokenSimulation(), workspace: new TokenSimulation() }
      const session = await open({ tokenSimulation: true, simulations })

      bpmnJs.lastModeler().fire('tokenSimulation.toggleMode', { active: true })
      expect(simulations.workspace.active.value).toBe(true)
      expect(simulations.tile.active.value).toBe(false)

      session.destroy()
      expect(simulations.workspace.active.value).toBe(false)
    })

    it('opens with the simulation switched on when the slide asks for it', async () => {
      await open({ tokenSimulation: true, simulateOnOpen: true })

      expect(bpmnJs.lastModeler().toggleMode.toggleMode).toHaveBeenLastCalledWith(true)
    })

    it('opens with the simulation off otherwise', async () => {
      await open({ tokenSimulation: true })

      expect(bpmnJs.lastModeler().toggleMode.toggleMode).not.toHaveBeenCalled()
    })

    it('selects nothing once the simulation runs, and stays in Model without telling a mode change', async () => {
      const session = await open({ tokenSimulation: true })
      const changes: string[] = []
      session.onChange(change => changes.push(change))

      bpmnJs.lastModeler().fire('tokenSimulation.toggleMode', { active: true })
      bpmnJs.lastModeler().fire('tokenSimulation.toggleMode', { active: false })

      expect(bpmnJs.lastModeler().selection.select).toHaveBeenCalledWith(null)
      expect(session.mode()).toBe('model')
      expect(changes).toEqual([])
    })
  })

  describe('exportChanges', () => {
    it('reports no changes while the model serialises as it did after the import', async () => {
      const session = await open()
      bpmnJs.lastModeler().fire('commandStack.changed')

      expect(await session.exportChanges()).toBeNull()
      expect(bpmnJs.lastModeler().saveXML).toHaveBeenCalledWith({ format: true })
    })

    it('hands back the formatted XML once it differs, and the current XML for Save', async () => {
      const session = await open()
      bpmnJs.savedXml = '<definitions>edited again</definitions>'

      expect(await session.exportChanges()).toBe('<definitions>edited again</definitions>')
      expect(await session.exportSource()).toBe('<definitions>edited again</definitions>')
    })

    it('reports no changes when saving yields no XML', async () => {
      bpmnJs.savedXml = undefined
      const session = await open()
      bpmnJs.lastModeler().fire('commandStack.changed')

      expect(await session.exportChanges()).toBeNull()
    })
  })

  it('tells the canvas about a resize', async () => {
    const session = await open()
    const { canvas: modelerCanvas } = bpmnJs.lastModeler()
    modelerCanvas.resized.mockClear()

    session.resized()

    expect(modelerCanvas.resized).toHaveBeenCalledOnce()
  })

  it('destroys the modeler', async () => {
    const session = await open()

    session.destroy()

    expect(bpmnJs.lastModeler().destroy).toHaveBeenCalledOnce()
  })

  describe('with the path simulation', () => {
    const PATH = { taken: ['Flow_1'], skipped: [], decisions: {}, measures: {} }
    const pathSimulation = { simulate: vi.fn(() => PATH), clear: vi.fn() }
    let data: ReturnType<typeof fakeScenarioData>

    function openWithPath(options: Partial<BpmnModelerOptions> = {}) {
      data = fakeScenarioData()
      bpmnJs.services = { pathSimulation, ...fakeDataSimulationServices() }
      return open({ pathSimulation: { engine: 'camunda7', data }, ...options })
    }

    it('adds the path simulation module for the engine', async () => {
      await openWithPath()

      expect(bpmnJs.lastModeler().options).toMatchObject({ additionalModules: ['path-simulation'], dataSimulation: { engine: 'camunda7' } })
    })

    it('joins the tile\'s data on open, naming its variables, and marks the path in Path only', async () => {
      const session = await openWithPath()
      const [target, place, marks] = data.attach.mock.calls[0]
      expect([place, marks]).toEqual(['workspace', false])
      expect(target.simulate({ orderTotal: 1 })).toBe(PATH)
      expect(data.setMarking).not.toHaveBeenCalled()

      session.setMode('path')

      expect(data.setMarking).toHaveBeenLastCalledWith(target, true)
    })

    it('stops marking when it leaves Path, and leaves the data on destroy', async () => {
      const session = await openWithPath()
      const [target] = data.attach.mock.calls[0]
      session.setMode('path')

      session.setMode('model')
      expect(data.setMarking).toHaveBeenLastCalledWith(target, false)

      session.destroy()
      expect(data.detach).toHaveBeenCalledWith(target)
    })

    it('goes back to Model when the token simulation is switched on in Path (T), and tells the workspace', async () => {
      const session = await openWithPath({ tokenSimulation: true })
      const [target] = data.attach.mock.calls[0]
      session.setMode('path')
      const changes: string[] = []
      session.onChange(change => changes.push(change))

      bpmnJs.lastModeler().fire('tokenSimulation.toggleMode', { active: true })

      expect(session.mode()).toBe('model')
      expect(changes).toEqual(['mode'])
      expect(data.setMarking).toHaveBeenLastCalledWith(target, false)
    })

    it('switches the token simulation off for Path', async () => {
      const session = await openWithPath({ tokenSimulation: true })

      session.setMode('path')

      expect(bpmnJs.lastModeler().toggleMode.toggleMode).toHaveBeenLastCalledWith(false)
    })

    it('reports every edit so the controls and the path can follow it', async () => {
      await openWithPath()

      bpmnJs.lastModeler().fire('commandStack.changed')
      bpmnJs.lastModeler().fire('commandStack.changed')

      expect(data.modelChanged).toHaveBeenCalledTimes(2)
    })
  })

  describe('with the data simulation', () => {
    const run = shallowRef<{ scenarioId: string | null; variables: Record<string, unknown> } | null>(null)

    function openWithData() {
      bpmnJs.services = { pathSimulation: { simulate: vi.fn(), clear: vi.fn() }, ...fakeDataSimulationServices() }
      run.value = null
      const data = fakeScenarioData()
      data.runData.mockImplementation(() => run.value)
      return { data, opening: open({ tokenSimulation: true, dataSimulation: { engine: 'zeebe', data } }) }
    }

    function dataSimulation() {
      return bpmnJs.services.dataSimulation as Record<'setEnabled' | 'selectScenario' | 'setStartVariables', ReturnType<typeof vi.fn>>
    }

    it('starts ▶ with the data pill\'s data instead of the start dialog, and names the pill\'s variables', async () => {
      const { data, opening } = openWithData()
      await opening
      run.value = { scenarioId: 'small-order', variables: { orderTotal: 1290 } }
      const start = vi.fn()

      ;(bpmnJs.services.dataStartForm as { open: (event: unknown, start: () => void) => void }).open({}, start)

      expect(dataSimulation().selectScenario).toHaveBeenCalledWith('small-order')
      expect(dataSimulation().setStartVariables).toHaveBeenCalledWith({ orderTotal: 1290 })
      expect(start).toHaveBeenCalled()
      expect(data.attach).toHaveBeenCalledWith(expect.anything(), 'workspace', false)
    })

    it('stays in Model when the data simulation switches on and restarts the run', async () => {
      const { opening } = openWithData()
      const session = await opening
      bpmnJs.lastModeler().toggleMode.toggleMode(true)
      const changes: string[] = []
      session.onChange(change => changes.push(change))
      // Like the plugin: switching the data simulation restarts a running token simulation.
      const toggleMode = bpmnJs.lastModeler().toggleMode
      dataSimulation().setEnabled.mockImplementation(() => { toggleMode.toggleMode(false); toggleMode.toggleMode(true) })

      run.value = { scenarioId: null, variables: { orderTotal: 5 } }
      await nextTick()

      expect(dataSimulation().setEnabled).toHaveBeenLastCalledWith(true)
      expect(session.mode()).toBe('model')
      expect(changes).not.toContain('mode')
    })
  })
})
