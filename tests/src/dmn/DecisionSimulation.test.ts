import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { DmnXmlReader, SimulationStore } from '@emaarco/dmn-js-simulation'
import { DecisionSimulation, type DmnJs } from '../../../src/dmn/DecisionSimulation'
import { DecisionTableViewer } from '../../../src/dmn/DecisionTableViewer'

const exampleXml = readFileSync(resolve(process.cwd(), 'public/example.dmn'), 'utf-8')
const uniqueXml = readFileSync(resolve(process.cwd(), 'public/hit-policies/unique.dmn'), 'utf-8')

// An event bus as dmn-js gives each view's viewer.
function fakeEventBus() {
  const listeners = new Map<string, ((event: any) => void)[]>()
  return {
    on: (event: string, listener: (event: any) => void) => listeners.set(event, [...(listeners.get(event) ?? []), listener]),
    off: (event: string, listener: (event: any) => void) => listeners.set(event, (listeners.get(event) ?? []).filter(l => l !== listener)),
    fire: (event: string, payload?: unknown) => (listeners.get(event) ?? []).forEach(listener => listener(payload)),
    count: (event: string) => listeners.get(event)?.length ?? 0,
  }
}

// The library's `dmnSimulation` service of one view: on/off shared by the dmn-js, availability per view.
function fakeService(state: { active: boolean }, available = true) {
  return {
    toggle: vi.fn((active = !state.active) => { state.active = active }),
    isActive: () => state.active,
    isAvailable: () => available,
  }
}

// A view's viewer: its services by name, `null` for one it has not registered.
function fakeViewer(services: Record<string, unknown>) {
  return { get: (name: string) => services[name] ?? null }
}

// A decision table's view with the library's real store over example.dmn's Dish table.
function tableViewer(state: { active: boolean }) {
  const store = new SimulationStore()
  store.setModel(new DmnXmlReader().readDecisionTable(exampleXml))
  const eventBus = fakeEventBus()
  const dmnSimulation = fakeService(state)
  return { store, eventBus, dmnSimulation, viewer: fakeViewer({ eventBus, dmnSimulation, simulationStore: store }) }
}

function drdViewer(state: { active: boolean }, available = true) {
  const eventBus = fakeEventBus()
  const dmnSimulation = fakeService(state, available)
  return { eventBus, dmnSimulation, viewer: fakeViewer({ eventBus, dmnSimulation }) }
}

// A dmn-js Viewer or Modeler: the active view's viewer, and `views.changed` after a switch.
function fakeDmnJs(active: { viewer: unknown }) {
  const eventBus = fakeEventBus()
  let activeViewer = active.viewer
  const dmnJs = {
    getActiveViewer: () => activeViewer,
    on: eventBus.on,
    off: eventBus.off,
  } as unknown as DmnJs
  return {
    dmnJs,
    eventBus,
    switchTo(next: { viewer: unknown }) {
      activeViewer = next.viewer
      eventBus.fire('views.changed')
    },
  }
}

describe('DecisionSimulation', () => {
  it('renders the library\'s compact row into an element of its own, with named, centred DRD badges', () => {
    const { tile } = DecisionSimulation.pair()
    const config = tile.config()

    expect(config).toMatchObject({
      active: false,
      layout: 'inline',
      evaluateOn: 'input',
      resetButton: 'icon',
      badgeLabel: 'named',
      badgeAlign: 'center',
    })
    expect(typeof config.container === 'function' && config.container('decisionTable')).toBe(tile.inputsHost)
    expect(typeof config.container === 'function' && config.container('drd')).toBe(tile.inputsHost)
  })

  it('starts the tile on with startsActive, and keeps its state for a rebuilt viewer', () => {
    const { tile } = DecisionSimulation.pair(true)
    expect(tile.config().active).toBe(true)

    const state = { active: true }
    const table = tableViewer(state)
    const dmnJs = fakeDmnJs(table)
    tile.attach(dmnJs.dmnJs)
    table.dmnSimulation.toggle(false)
    table.eventBus.fire('dmnSimulation.toggle', { active: false })
    tile.detach(dmnJs.dmnJs)

    expect(tile.active.value).toBe(false)
    expect(tile.config().active).toBe(false)
  })

  it('opens the workspace in the state the tile is in at Open', () => {
    const { tile, workspace } = DecisionSimulation.pair()
    expect(workspace.config().active).toBe(false)

    const state = { active: false }
    const table = tableViewer(state)
    tile.attach(fakeDmnJs(table).dmnJs)
    table.eventBus.fire('dmnSimulation.toggle', { active: true })

    expect(workspace.config().active).toBe(true)
  })

  it('reads the state of the view it attaches to, and switches it through the library\'s service', () => {
    const { tile } = DecisionSimulation.pair()
    const state = { active: true }
    const table = tableViewer(state)
    expect(tile.available.value).toBe(false)

    tile.attach(fakeDmnJs(table).dmnJs)
    expect(tile.available.value).toBe(true)
    expect(tile.active.value).toBe(true)

    tile.toggle()
    expect(table.dmnSimulation.toggle).toHaveBeenCalledOnce()
  })

  it('follows the library\'s toggle and availability events', () => {
    const { tile } = DecisionSimulation.pair()
    const drd = drdViewer({ active: false }, false)
    tile.attach(fakeDmnJs(drd).dmnJs)
    expect(tile.available.value).toBe(false)

    drd.eventBus.fire('dmnSimulation.availability', { available: true })
    drd.eventBus.fire('dmnSimulation.toggle', { active: true })

    expect(tile.available.value).toBe(true)
    expect(tile.active.value).toBe(true)
  })

  it('follows the view dmn-js shows: a drilled-in table, a view without the library', () => {
    const { workspace } = DecisionSimulation.pair()
    const state = { active: true }
    const drd = drdViewer(state)
    const table = tableViewer(state)
    const dmnJs = fakeDmnJs(drd)
    workspace.attach(dmnJs.dmnJs)

    dmnJs.switchTo(table)
    expect(drd.eventBus.count('dmnSimulation.toggle')).toBe(0)
    expect(table.eventBus.count('dmnSimulation.toggle')).toBe(1)
    workspace.toggle()
    expect(table.dmnSimulation.toggle).toHaveBeenCalledOnce()

    // A literal expression has no simulation: no Simulate.
    dmnJs.switchTo({ viewer: fakeViewer({ eventBus: fakeEventBus() }) })
    expect(workspace.available.value).toBe(false)
  })

  it('lets go of its dmn-js, and only of the one it holds', () => {
    const { tile } = DecisionSimulation.pair()
    const first = tableViewer({ active: true })
    const second = tableViewer({ active: true })
    const firstDmnJs = fakeDmnJs(first)
    const secondDmnJs = fakeDmnJs(second)
    tile.attach(firstDmnJs.dmnJs)
    tile.attach(secondDmnJs.dmnJs)

    expect(first.eventBus.count('dmnSimulation.toggle')).toBe(0)
    expect(firstDmnJs.eventBus.count('views.changed')).toBe(0)
    tile.detach(firstDmnJs.dmnJs)
    expect(second.eventBus.count('dmnSimulation.toggle')).toBe(1)

    tile.detach(secondDmnJs.dmnJs)
    expect(second.eventBus.count('dmnSimulation.toggle')).toBe(0)
    expect(secondDmnJs.eventBus.count('views.changed')).toBe(0)
    second.store.setValue(0, 'Fall')
    tile.attach(fakeDmnJs(tableViewer({ active: true })).dmnJs)
    expect(tile.available.value).toBe(true)
  })

  it('keeps Simulate in place while a rebuilt viewer imports (a theme switch)', () => {
    const { tile } = DecisionSimulation.pair()
    const table = fakeDmnJs(tableViewer({ active: false }))
    tile.attach(table.dmnJs)

    tile.detach(table.dmnJs)

    expect(tile.available.value).toBe(true)
  })

  describe('values', () => {
    it('opens the workspace\'s table with the tile\'s values and its result', () => {
      const { tile, workspace } = DecisionSimulation.pair(true)
      const tileTable = tableViewer({ active: true })
      tile.attach(fakeDmnJs(tileTable).dmnJs)
      tileTable.store.setValue(0, 'Spring')
      tileTable.store.setValue(1, '6')

      const workspaceTable = tableViewer({ active: true })
      workspace.attach(fakeDmnJs(workspaceTable).dmnJs)

      expect(workspaceTable.store.getValues()).toEqual(['Spring', '6'])
      expect(workspaceTable.store.getResult()?.reportedRuleIndices).toEqual([2])
    })

    it('gives a rebuilt tile viewer the values the last one had', () => {
      const { tile } = DecisionSimulation.pair(true)
      const before = tableViewer({ active: true })
      const beforeDmnJs = fakeDmnJs(before)
      tile.attach(beforeDmnJs.dmnJs)
      before.store.setValue(0, 'Winter')
      tile.detach(beforeDmnJs.dmnJs)

      const after = tableViewer({ active: true })
      tile.attach(fakeDmnJs(after).dmnJs)

      expect(after.store.getValues()).toEqual(['Winter', ''])
    })

    it('takes the workspace\'s values back to the tile on Done', () => {
      const { tile, workspace } = DecisionSimulation.pair(true)
      const tileTable = tableViewer({ active: true })
      tile.attach(fakeDmnJs(tileTable).dmnJs)
      tileTable.store.setValue(0, 'Spring')
      const workspaceTable = tableViewer({ active: true })
      const workspaceDmnJs = fakeDmnJs(workspaceTable)
      workspace.attach(workspaceDmnJs.dmnJs)
      workspaceTable.store.setValue(0, 'Fall')
      workspaceTable.store.setValue(1, '3')

      workspace.detach(workspaceDmnJs.dmnJs)

      expect(tileTable.store.getValues()).toEqual(['Fall', '3'])
      expect(tileTable.store.getResult()?.reportedRuleIndices).toEqual([0])
    })

    it('remembers a reset', () => {
      const { tile, workspace } = DecisionSimulation.pair(true)
      const tileTable = tableViewer({ active: true })
      tile.attach(fakeDmnJs(tileTable).dmnJs)
      tileTable.store.setValue(0, 'Spring')
      tileTable.store.reset()

      const workspaceTable = tableViewer({ active: true })
      workspace.attach(fakeDmnJs(workspaceTable).dmnJs)

      expect(workspaceTable.store.getValues()).toEqual(['', ''])
    })

    it('gives the tile drawn again after an edit on Done the workspace\'s values, with its result', () => {
      const { tile, workspace } = DecisionSimulation.pair(true)
      const tileBefore = tableViewer({ active: true })
      const tileBeforeDmnJs = fakeDmnJs(tileBefore)
      tile.attach(tileBeforeDmnJs.dmnJs)
      tileBefore.store.setValue(0, 'Spring')
      const workspaceTable = tableViewer({ active: true })
      const workspaceDmnJs = fakeDmnJs(workspaceTable)
      workspace.attach(workspaceDmnJs.dmnJs)
      workspaceTable.store.setValue(0, 'Fall')
      workspaceTable.store.setValue(1, '3')

      workspace.detach(workspaceDmnJs.dmnJs)
      tile.detach(tileBeforeDmnJs.dmnJs)
      const tileAfter = tableViewer({ active: true })
      tile.attach(fakeDmnJs(tileAfter).dmnJs)

      expect(tileAfter.store.getValues()).toEqual(['Fall', '3'])
      expect(tileAfter.store.getResult()?.reportedRuleIndices).toEqual([0])
    })

    it('does not take another table\'s blank values for the user\'s: dmn-js shows every table in one store', () => {
      const { tile, workspace } = DecisionSimulation.pair(true)
      const tileTable = tableViewer({ active: true })
      tile.attach(fakeDmnJs(tileTable).dmnJs)
      const workspaceTable = tableViewer({ active: true })
      const workspaceDmnJs = fakeDmnJs(workspaceTable)
      workspace.attach(workspaceDmnJs.dmnJs)
      workspaceTable.store.setValue(0, 'Fall')
      workspaceTable.store.setValue(1, '6')

      const dish = workspaceTable.store.getModel()!
      workspaceTable.store.setModel({ ...dish, decisionId: 'Decision_Other' })
      workspaceTable.store.setModel(dish)
      workspace.detach(workspaceDmnJs.dmnJs)

      expect(tileTable.store.getValues()).toEqual(['Fall', '6'])
    })

    it('evaluates an edited table again: the library drops the result of a changed model', () => {
      const { workspace } = DecisionSimulation.pair(true)
      const table = tableViewer({ active: true })
      workspace.attach(fakeDmnJs(table).dmnJs)
      table.store.setValue(0, 'Fall')
      table.store.setValue(1, '3')
      table.store.run()

      const dish = table.store.getModel()!
      table.store.setModel({ ...dish, rules: dish.rules.map((rule, index) => index === 0 ? { ...rule, outputEntries: ['"Goulash"'] } : rule) })

      expect(table.store.getResult()?.outputs).toEqual([{ Dish: 'Goulash' }])
    })

    it('leaves a table that holds values of its own (a DRD run reflected into it), also one drilled into later', () => {
      const { tile, workspace } = DecisionSimulation.pair(true)
      const tileTable = tableViewer({ active: true })
      tile.attach(fakeDmnJs(tileTable).dmnJs)
      tileTable.store.setValue(0, 'Spring')

      const drd = drdViewer({ active: true })
      const workspaceTable = tableViewer({ active: true })
      const dmnJs = fakeDmnJs(drd)
      workspace.attach(dmnJs.dmnJs)
      dmnJs.switchTo(workspaceTable)

      expect(workspaceTable.store.getValues()).toEqual(['', ''])
    })
  })

  describe('with dmn-js and the library', () => {
    afterEach(() => document.body.replaceChildren())

    async function showTable(simulation: DecisionSimulation) {
      const container = document.createElement('div')
      document.body.append(container, simulation.inputsHost)
      const viewer = new DecisionTableViewer(container, simulation)
      await viewer.show(uniqueXml)
      return { container, viewer }
    }

    it('renders the inputs into its element once switched on, and marks the matched rule', async () => {
      const { tile } = DecisionSimulation.pair()
      const { container } = await showTable(tile)
      expect(tile.available.value).toBe(true)
      expect(tile.inputsHost.querySelector('.dmn-sim--inline')).toBeNull()

      tile.toggle()
      expect(tile.active.value).toBe(true)
      const input = tile.inputsHost.querySelector<HTMLInputElement>('.dmn-sim--inline input')!
      input.value = '2500'
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await new Promise(resolve => setTimeout(resolve, 200))

      const rows = [...container.querySelectorAll('tbody tr')].map(row => row.classList.contains('dmn-sim-match'))
      expect(rows.slice(0, 3)).toEqual([false, true, false])
      expect(tile.inputsHost.textContent).toContain('Rule 2')
    })

    it('registers the store the values are carried through as `simulationStore`', async () => {
      const { tile } = DecisionSimulation.pair(true)
      const { viewer } = await showTable(tile)

      const store = (viewer as unknown as { viewer: any }).viewer.getActiveViewer().get('simulationStore')
      expect(store).toBeInstanceOf(SimulationStore)
      expect(typeof store.setValue).toBe('function')
    })
  })
})
