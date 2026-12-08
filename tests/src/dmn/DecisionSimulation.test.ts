import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { RawValue } from '@emaarco/dmn-js-simulation'
import { DecisionSimulation, type DmnJs } from '../../../src/dmn/DecisionSimulation'
import { DecisionTableViewer } from '../../../src/dmn/DecisionTableViewer'
import DmnViewer from 'dmn-js/lib/Viewer'
import DmnSimulationModule from '@emaarco/dmn-js-simulation'

const uniqueXml = readFileSync(resolve(process.cwd(), 'demo/public/hit-policies/unique.dmn'), 'utf-8')
// Without its DRD layout: jsdom draws no SVG, and dmn-js opens a file without DMNDI on its first table.
const dinnerTablesXml = readFileSync(resolve(process.cwd(), 'demo/public/dinner.dmn'), 'utf-8')
  .replace(/<dmndi:DMNDI>[\s\S]*<\/dmndi:DMNDI>/, '')

// The ids of the inputs in demo/public/dinner.dmn: the Dish table's, the Beverages table's, the DRD's input data.
const DISH_INPUTS = ['Input_Season', 'Input_Guests']
const BEVERAGES_INPUTS = ['Input_Dish', 'Input_Children']
const DRD_INPUTS = ['InputData_Season', 'InputData_Guests', 'InputData_Children']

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

// A view's viewer: its services by name, `null` for one it has not registered.
function fakeViewer(services: Record<string, unknown>) {
  return { get: (name: string) => services[name] ?? null }
}

// A view (a decision table, a DRD) with the library's `dmnSimulation` service: on/off shared by the dmn-js,
// availability per view, its inputs' values by id (`setValues` sets the named ones and ignores unknown ids).
function fakeView(state: { active: boolean }, inputIds: string[], available = true) {
  const values: Record<string, RawValue> = Object.fromEntries(inputIds.map(id => [id, '']))
  const eventBus = fakeEventBus()
  const dmnSimulation = {
    toggle: vi.fn((active = !state.active) => { state.active = active }),
    isActive: () => state.active,
    isAvailable: () => available,
    getValues: () => ({ ...values }),
    setValues: vi.fn((next: Record<string, RawValue>) => {
      for (const [id, value] of Object.entries(next)) if (id in values) values[id] = value
    }),
  }
  return { eventBus, dmnSimulation, values, viewer: fakeViewer({ eventBus, dmnSimulation }) }
}

const tableView = (state: { active: boolean }, inputIds = DISH_INPUTS) => fakeView(state, inputIds)
const drdView = (state: { active: boolean }, available = true) => fakeView(state, DRD_INPUTS, available)

// A dmn-js Viewer or Modeler: the active view's viewer. Opening a view fires `import.render.start` while the view it
// leaves is still the followed one, `import.render.complete` once the new one has opened, later `views.changed`.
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
      eventBus.fire('import.render.start')
      activeViewer = next.viewer
      eventBus.fire('import.render.complete')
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
    const table = tableView(state)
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
    const table = tableView(state)
    tile.attach(fakeDmnJs(table).dmnJs)
    table.eventBus.fire('dmnSimulation.toggle', { active: true })

    expect(workspace.config().active).toBe(true)
  })

  it('reads the state of the view it attaches to, and switches it through the library\'s service', () => {
    const { tile } = DecisionSimulation.pair()
    const state = { active: true }
    const table = tableView(state)
    expect(tile.available.value).toBe(false)

    tile.attach(fakeDmnJs(table).dmnJs)
    expect(tile.available.value).toBe(true)
    expect(tile.active.value).toBe(true)

    tile.toggle()
    expect(table.dmnSimulation.toggle).toHaveBeenCalledOnce()
  })

  it('follows the library\'s toggle and availability events', () => {
    const { tile } = DecisionSimulation.pair()
    const drd = drdView({ active: false }, false)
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
    const drd = drdView(state)
    const table = tableView(state)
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
    const first = tableView({ active: true })
    const second = tableView({ active: true })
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
    tile.attach(fakeDmnJs(tableView({ active: true })).dmnJs)
    expect(tile.available.value).toBe(true)
  })

  it('keeps Simulate in place while a rebuilt viewer imports (a theme switch)', () => {
    const { tile } = DecisionSimulation.pair()
    const table = fakeDmnJs(tableView({ active: false }))
    tile.attach(table.dmnJs)

    tile.detach(table.dmnJs)

    expect(tile.available.value).toBe(true)
  })

  describe('values', () => {
    it('opens the workspace\'s table with the tile\'s values, by input id', () => {
      const { tile, workspace } = DecisionSimulation.pair(true)
      const tileTable = tableView({ active: true })
      tile.attach(fakeDmnJs(tileTable).dmnJs)
      tileTable.values.Input_Season = 'Spring'
      tileTable.values.Input_Guests = '6'

      const workspaceTable = tableView({ active: true })
      workspace.attach(fakeDmnJs(workspaceTable).dmnJs)

      expect(workspaceTable.values).toEqual({ Input_Season: 'Spring', Input_Guests: '6' })
    })

    it('opens the workspace\'s DRD with the tile DRD\'s values, and takes them back on Done', () => {
      const { tile, workspace } = DecisionSimulation.pair()
      const tileDrd = drdView({ active: true })
      tile.attach(fakeDmnJs(tileDrd).dmnJs)
      tileDrd.values.InputData_Season = 'Fall'

      const workspaceDrd = drdView({ active: true })
      const workspaceDmnJs = fakeDmnJs(workspaceDrd)
      workspace.attach(workspaceDmnJs.dmnJs)
      expect(workspaceDrd.values).toMatchObject({ InputData_Season: 'Fall', InputData_Guests: '' })
      workspaceDrd.values.InputData_Guests = '3'

      workspace.detach(workspaceDmnJs.dmnJs)

      expect(tileDrd.values).toEqual({ InputData_Season: 'Fall', InputData_Guests: '3', InputData_Children: '' })
    })

    it('takes the DRD\'s values back on Done while the workspace shows a decision drilled into', () => {
      const { tile, workspace } = DecisionSimulation.pair()
      const tileDrd = drdView({ active: true })
      tile.attach(fakeDmnJs(tileDrd).dmnJs)
      const state = { active: true }
      const workspaceDrd = drdView(state)
      const workspaceDmnJs = fakeDmnJs(workspaceDrd)
      workspace.attach(workspaceDmnJs.dmnJs)
      workspaceDrd.values.InputData_Season = 'Winter'

      workspaceDmnJs.switchTo(tableView(state, BEVERAGES_INPUTS))
      workspace.detach(workspaceDmnJs.dmnJs)

      expect(tileDrd.values.InputData_Season).toBe('Winter')
    })

    it('gives a rebuilt tile viewer the values the last one had', () => {
      const { tile } = DecisionSimulation.pair(true)
      const before = tableView({ active: true })
      const beforeDmnJs = fakeDmnJs(before)
      tile.attach(beforeDmnJs.dmnJs)
      before.values.Input_Season = 'Winter'
      tile.detach(beforeDmnJs.dmnJs)

      const after = tableView({ active: true })
      tile.attach(fakeDmnJs(after).dmnJs)

      expect(after.values).toEqual({ Input_Season: 'Winter', Input_Guests: '' })
    })

    it('gives a tile viewer that replaces another before it went the values the other had (a theme switch)', () => {
      const { tile } = DecisionSimulation.pair()
      const before = drdView({ active: true })
      tile.attach(fakeDmnJs(before).dmnJs)
      before.values.InputData_Children = 'true'

      const after = drdView({ active: true })
      tile.attach(fakeDmnJs(after).dmnJs)

      expect(after.values.InputData_Children).toBe('true')
    })

    it('takes the workspace\'s values back to the tile on Done, also into a tile drawn again after an edit', () => {
      const { tile, workspace } = DecisionSimulation.pair(true)
      const tileBefore = tableView({ active: true })
      const tileBeforeDmnJs = fakeDmnJs(tileBefore)
      tile.attach(tileBeforeDmnJs.dmnJs)
      tileBefore.values.Input_Season = 'Spring'
      const workspaceTable = tableView({ active: true })
      const workspaceDmnJs = fakeDmnJs(workspaceTable)
      workspace.attach(workspaceDmnJs.dmnJs)
      workspaceTable.values.Input_Season = 'Fall'
      workspaceTable.values.Input_Guests = '3'

      workspace.detach(workspaceDmnJs.dmnJs)
      expect(tileBefore.values).toEqual({ Input_Season: 'Fall', Input_Guests: '3' })

      tile.detach(tileBeforeDmnJs.dmnJs)
      const tileAfter = tableView({ active: true })
      tile.attach(fakeDmnJs(tileAfter).dmnJs)
      expect(tileAfter.values).toEqual({ Input_Season: 'Fall', Input_Guests: '3' })
    })

    it('remembers a reset', () => {
      const { tile, workspace } = DecisionSimulation.pair(true)
      const tileTable = tableView({ active: true })
      const tileDmnJs = fakeDmnJs(tileTable)
      tile.attach(tileDmnJs.dmnJs)
      tileTable.values.Input_Season = 'Spring'
      tile.detach(tileDmnJs.dmnJs)
      const rebuilt = tableView({ active: true })
      tile.attach(fakeDmnJs(rebuilt).dmnJs)
      rebuilt.values.Input_Season = ''

      const workspaceTable = tableView({ active: true })
      workspace.attach(fakeDmnJs(workspaceTable).dmnJs)

      expect(workspaceTable.values).toEqual({ Input_Season: '', Input_Guests: '' })
    })

    it('remembers a table left for another in the same viewer', () => {
      const { tile, workspace } = DecisionSimulation.pair()
      const tileDish = tableView({ active: true })
      tile.attach(fakeDmnJs(tileDish).dmnJs)
      const state = { active: true }
      const dish = tableView(state)
      const workspaceDmnJs = fakeDmnJs(dish)
      workspace.attach(workspaceDmnJs.dmnJs)
      dish.values.Input_Guests = '8'

      workspaceDmnJs.switchTo(tableView(state, BEVERAGES_INPUTS))
      workspace.detach(workspaceDmnJs.dmnJs)

      expect(tileDish.values.Input_Guests).toBe('8')
    })

    it('leaves a view that holds values of its own when it attaches (a DRD run reflected into the table it opens on)', () => {
      const { tile, workspace } = DecisionSimulation.pair(true)
      const tileTable = tableView({ active: true })
      tile.attach(fakeDmnJs(tileTable).dmnJs)
      tileTable.values.Input_Season = 'Spring'

      const reflected = tableView({ active: true })
      reflected.values.Input_Season = 'Winter'
      workspace.attach(fakeDmnJs(reflected).dmnJs)

      expect(reflected.values.Input_Season).toBe('Winter')
      expect(reflected.dmnSimulation.setValues).not.toHaveBeenCalled()
    })
  })

  describe('with dmn-js and the library', () => {
    // Destroyed after each test: a viewer left alive re-renders once the library's input pause has passed, possibly after
    // jsdom is gone ("document is not defined").
    const shownViewers: DecisionTableViewer[] = []
    afterEach(() => {
      shownViewers.splice(0).forEach(viewer => viewer.destroy())
      document.body.replaceChildren()
    })

    async function showTile(simulation: DecisionSimulation, xml: string, decisionId: string) {
      const container = document.createElement('div')
      document.body.append(container, simulation.inputsHost)
      const tileViewer = new DecisionTableViewer(container, simulation, decisionId)
      shownViewers.push(tileViewer)
      await tileViewer.show(xml)
      return { viewer: (tileViewer as unknown as { viewer: any }).viewer }
    }

    async function showTable(simulation: DecisionSimulation) {
      const container = document.createElement('div')
      document.body.append(container, simulation.inputsHost)
      const viewer = new DecisionTableViewer(container, simulation)
      shownViewers.push(viewer)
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

    it('carries the values of a table through the library\'s service, with its result', async () => {
      const { tile, workspace } = DecisionSimulation.pair(true)
      await showTable(tile)
      const tileInput = tile.inputsHost.querySelector<HTMLInputElement>('.dmn-sim--inline input')!
      tileInput.value = '7000'
      tileInput.dispatchEvent(new Event('input', { bubbles: true }))

      const { container, viewer } = await showTable(workspace)

      const service = (viewer as unknown as { viewer: any }).viewer.getActiveViewer().get('dmnSimulation')
      expect(service.getValues()).toEqual({ in_spend: '7000' })
      const rows = [...container.querySelectorAll('tbody tr')].map(row => row.classList.contains('dmn-sim-match'))
      expect(rows.slice(0, 3)).toEqual([false, false, true])
    })

    it('remembers a table left for another in one dmn-js, and carries each table\'s values only to that table', async () => {
      const { tile, workspace } = DecisionSimulation.pair(true)
      const container = document.createElement('div')
      document.body.append(container, workspace.inputsHost)
      const dmnJs = new DmnViewer({
        container,
        common: { dmnSimulation: workspace.config() },
        decisionTable: { additionalModules: [DmnSimulationModule.decisionTable] },
      })
      await dmnJs.importXML(dinnerTablesXml)
      const tableOf = (decisionId: string) => dmnJs.getViews().find((view: any) => view.element.id === decisionId)
      const service = () => dmnJs.getActiveViewer().get('dmnSimulation')
      await dmnJs.open(tableOf('Decision_Dish'))
      workspace.attach(dmnJs)
      service().setValues({ Input_Season: 'Fall', Input_Guests: '3' })

      await dmnJs.open(tableOf('Decision_Beverages'))
      expect(service().getValues()).toEqual({ Input_Dish: '', Input_Children: '' })
      service().setValues({ Input_Children: 'true' })
      workspace.detach(dmnJs)
      dmnJs.destroy()

      const { viewer } = await showTile(tile, dinnerTablesXml, 'Decision_Dish')
      expect(viewer.getActiveViewer().get('dmnSimulation').getValues()).toEqual({ Input_Season: 'Fall', Input_Guests: '3' })
    })
  })
})
