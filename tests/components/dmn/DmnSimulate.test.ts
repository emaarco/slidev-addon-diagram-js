import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'

enableAutoUnmount(afterEach)

const { MockDmnViewer, viewer, MockDmnModeler, modeler, slideEnterCallbacks } = vi.hoisted(() => ({
  MockDmnViewer: vi.fn(),
  viewer: {
    importXML: vi.fn(),
    getViews: vi.fn(),
    open: vi.fn(),
    destroy: vi.fn(),
  },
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
  slideEnterCallbacks: [] as Array<() => Promise<void> | void>,
}))

vi.mock('dmn-js/lib/Viewer', () => ({ default: MockDmnViewer }))
vi.mock('dmn-js/lib/Modeler', () => ({ default: MockDmnModeler }))
vi.mock('@slidev/client', () => ({
  onSlideEnter: (callback: () => void) => { slideEnterCallbacks.push(callback) },
}))

import DmnSimulate from '../../../components/dmn/DmnSimulate.vue'

const exampleXml = readFileSync(resolve(process.cwd(), 'public/example.dmn'), 'utf-8')
const catchAllSeasonXml = exampleXml.replace('<text>"Spring"</text>', '<text></text>')
const TABLE_VIEW = { type: 'decisionTable', element: { id: 'Decision_Dish' } }
const EXAMPLE_RULE_COUNT = 3

function mockFetch(xml = exampleXml) {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, text: () => Promise.resolve(xml) })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function mockFetchFailure() {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))
}

// Stands in for the head and rows dmn-js renders when it opens a decision table.
function renderFakeDecisionTable(container: HTMLElement) {
  container.innerHTML = `
    <div class="tjs-table-container">
      <div class="dmn-decision-table-container">
        <table>
          <thead><tr>
            <th class="index-column hit-policy"></th>
            <th class="input-cell" data-col-id="Input_Season"></th>
            <th class="input-cell" data-col-id="Input_GuestCount"></th>
            <th class="output-cell"></th>
            <th class="annotation"></th>
          </tr></thead>
          <tbody>${'<tr><td></td></tr>'.repeat(EXAMPLE_RULE_COUNT)}</tbody>
        </table>
      </div>
    </div>`
}

function giveTableSize(wrapper: VueWrapper) {
  const element = wrapper.find('.live-diagram-canvas').element
  Object.defineProperty(element, 'clientWidth', { value: 800, configurable: true })
  Object.defineProperty(element, 'clientHeight', { value: 400, configurable: true })
}

function mountSimulate(props: Record<string, unknown> = {}) {
  const wrapper = mount(DmnSimulate, { attachTo: document.body, props: { dmnFilePath: 'example.dmn', ...props } })
  giveTableSize(wrapper)
  return wrapper
}

// Drains the requestAnimationFrame polyfill (setTimeout 0) and the promise queue.
async function settle() {
  for (let i = 0; i < 4; i++) {
    await new Promise(resolve => setTimeout(resolve, 0))
    await flushPromises()
  }
}

async function enterSlide() {
  await slideEnterCallbacks.at(-1)!()
  await settle()
}

// The value row under the table's header, added to the tile's table.
function valueRow(wrapper: VueWrapper): HTMLElement | null {
  return wrapper.element.querySelector('.decision-value-row')
}

async function fillInputs(wrapper: VueWrapper, season: string, guests: string) {
  const row = valueRow(wrapper)!
  const select = row.querySelector<HTMLInputElement>('input[name="Season"]')!
  select.value = season
  select.dispatchEvent(new Event('input'))
  const number = row.querySelector<HTMLInputElement>('input[name="Number of Guests"]')!
  number.value = guests
  number.dispatchEvent(new Event('input'))
  await settle()
}

// The output column's cell in the value row: the result once every input has a value.
function resultCell(root: ParentNode): string | null {
  return root.querySelector('.decision-value-result')?.textContent ?? null
}

function ruleRowClasses(wrapper: VueWrapper): string[][] {
  return wrapper.findAll('tbody tr').map(row => row.classes())
}

function workspace() {
  return document.body.querySelector('.diagram-workspace')
}

async function openWorkspace() {
  document.body.querySelector<HTMLButtonElement>('.dmn-simulate button[title="Open"]')!.click()
  await settle()
}

// The workspace's dmn-js modeler, open on the example's table; its viewer fires the edits.
let tableEdited: () => void = () => {}
function mockModeler() {
  modeler.importXML.mockResolvedValue(undefined)
  modeler.saveXML.mockResolvedValue({ xml: exampleXml })
  modeler.getViews.mockReturnValue([{ type: 'drd', element: { id: 'Definitions' } }, TABLE_VIEW])
  modeler.getActiveView.mockReturnValue(TABLE_VIEW)
  modeler.getDefinitions.mockReturnValue({ id: 'Definitions', dmnDI: {} })
  modeler.getActiveViewer.mockReturnValue({
    get: (name: string) => (name === 'eventBus'
      ? { on: (event: string, listener: () => void) => { if (event === 'commandStack.changed') tableEdited = listener } }
      : undefined),
  })
  MockDmnModeler.mockImplementation(function ({ container }: { container: HTMLElement }) {
    renderFakeDecisionTable(container)
    return modeler
  })
}

describe('DmnSimulate.vue', () => {
  beforeEach(() => {
    slideEnterCallbacks.length = 0
    viewer.importXML.mockResolvedValue(undefined)
    viewer.getViews.mockReturnValue([TABLE_VIEW])
    MockDmnViewer.mockImplementation(function ({ container }: { container: HTMLElement }) {
      viewer.open.mockImplementation(async () => renderFakeDecisionTable(container))
      return viewer
    })
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('shows a loading state while the file is fetched', () => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise(() => {})))
    const wrapper = mountSimulate()

    expect(wrapper.text()).toContain('Loading DMN diagram...')
    expect(valueRow(wrapper)).toBeNull()
  })

  it('renders the decision table into the table wrapper', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()

    expect(MockDmnViewer).toHaveBeenCalledWith({ container: wrapper.find('.live-diagram-canvas').element, drd: { drdRenderer: {} } })
    expect(viewer.importXML).toHaveBeenCalledWith(exampleXml)
    expect(viewer.open).toHaveBeenCalledWith(TABLE_VIEW)
    expect(wrapper.findAll('tbody tr')).toHaveLength(EXAMPLE_RULE_COUNT)
  })

  it('puts a value row under the table\'s header: a control per input, Reset in the index cell, no form or pill', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()

    const row = valueRow(wrapper)!
    expect(row.previousElementSibling?.querySelector('[data-col-id="Input_Season"]')).not.toBeNull()
    expect([...row.querySelectorAll('input')].map(control => control.getAttribute('name'))).toEqual(['Season', 'Number of Guests'])
    const season = row.querySelector('input[name="Season"]')!
    expect([...row.querySelectorAll(`datalist#${season.getAttribute('list')} option`)].map(option => option.getAttribute('value'))).toEqual(['Fall', 'Winter', 'Spring'])
    expect(row.querySelector('.index-column .decision-value-reset')).not.toBeNull()
    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.find('.data-pill-anchor').exists()).toBe(false)
  })

  it('marks nothing until every input has a value', async () => {
    mockFetch(catchAllSeasonXml)
    const wrapper = mountSimulate()
    await settle()

    await fillInputs(wrapper, '', '6')

    expect(resultCell(wrapper.element)).toBeNull()
    expect(ruleRowClasses(wrapper)).toEqual([[], [], []])
  })

  it('evaluates as soon as every input has a value: the output in the value row, the reported rule highlighted', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()

    await fillInputs(wrapper, 'Spring', '6')

    expect(resultCell(wrapper.element)).toBe('Stew')
    expect(ruleRowClasses(wrapper)).toEqual([[], [], ['sim-match']])
  })

  it('takes a value none of the rules tests for, so a catch-all rule can be shown', async () => {
    mockFetch(catchAllSeasonXml)
    const wrapper = mountSimulate()
    await settle()

    await fillInputs(wrapper, 'Summer', '6')

    expect(resultCell(wrapper.element)).toBe('Stew')
    expect(ruleRowClasses(wrapper)).toEqual([[], [], ['sim-match']])
  })

  it('shows a dash and no rule when nothing matches', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()

    await fillInputs(wrapper, 'Winter', '20')

    expect(resultCell(wrapper.element)).toBe('–')
    expect(ruleRowClasses(wrapper)).toEqual([[], [], []])
  })

  it('shows a broken hit policy in the data pill', async () => {
    const overlappingUniqueXml = exampleXml
      .replace('hitPolicy="FIRST"', 'hitPolicy="UNIQUE"')
      .replace('<text>"Spring"</text>', '<text>"Fall"</text>')
    mockFetch(overlappingUniqueXml)
    const wrapper = mountSimulate()
    await settle()

    await fillInputs(wrapper, 'Fall', '6')

    expect(wrapper.find('.data-pill-notice').text()).toBe('UNIQUE hit policy violated: 2 rules matched (expected at most one)')
  })

  it('evaluates again on every change', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()
    await fillInputs(wrapper, 'Fall', '8')
    expect(ruleRowClasses(wrapper)).toEqual([['sim-match'], [], []])

    await fillInputs(wrapper, 'Fall', '9')

    expect(resultCell(wrapper.element)).toBe('–')
    expect(ruleRowClasses(wrapper)).toEqual([[], [], []])
  })

  it('resets the values and the highlighted rules', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()
    await fillInputs(wrapper, 'Fall', '8')

    valueRow(wrapper)!.querySelector<HTMLButtonElement>('.decision-value-reset')!.click()
    await settle()

    expect([...valueRow(wrapper)!.querySelectorAll<HTMLInputElement>('input')].map(control => control.value)).toEqual(['', ''])
    expect(ruleRowClasses(wrapper)).toEqual([[], [], []])
  })

  it('shows an error and no value row when the decision table cannot be found', async () => {
    viewer.getViews.mockReturnValue([{ type: 'drd' }])
    mockFetch()
    const wrapper = mountSimulate()
    await settle()

    expect(wrapper.text()).toContain('Failed to load DMN')
    expect(valueRow(wrapper)).toBeNull()
  })

  it('shows an error when the file cannot be fetched', async () => {
    mockFetchFailure()
    const wrapper = mountSimulate()
    await settle()

    expect(wrapper.text()).toContain('Failed to load DMN')
  })

  it('retries after an error when the slide is entered again', async () => {
    mockFetchFailure()
    const wrapper = mountSimulate()
    await settle()

    mockFetch()
    await enterSlide()

    expect(wrapper.text()).not.toContain('Failed to load DMN')
    expect(valueRow(wrapper)!.querySelectorAll('input')).toHaveLength(2)
    expect(viewer.open).toHaveBeenCalledWith(TABLE_VIEW)
  })

  it('does not fetch or render again when the slide is entered after mounting', async () => {
    const fetchMock = mockFetch()
    mountSimulate()
    await settle()

    await enterSlide()

    expect(fetchMock).toHaveBeenCalledOnce()
    expect(MockDmnViewer).toHaveBeenCalledOnce()
  })

  it('fetches once when the slide is entered while the file is still loading', async () => {
    const fetchMock = mockFetch()
    mountSimulate()

    await enterSlide()

    expect(fetchMock).toHaveBeenCalledOnce()
    expect(MockDmnViewer).toHaveBeenCalledOnce()
  })

  it('keeps the entered values when the slide is entered again', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()
    await fillInputs(wrapper, 'Fall', '8')

    await enterSlide()

    expect(valueRow(wrapper)!.querySelector<HTMLInputElement>('input[name="Season"]')!.value).toBe('Fall')
  })

  it('applies the font size and height to the table wrapper', async () => {
    mockFetch()
    const wrapper = mountSimulate({ fontSize: '14px', height: '300px' })
    const element = wrapper.find('div.dmn-table-wrapper').element as HTMLElement

    expect(element.style.getPropertyValue('--dmn-table-font-size')).toBe('14px')
    expect(element.style.height).toBe('300px')
  })

  it('hides the "View DRD" button and annotations by default', () => {
    mockFetch()
    const classes = mountSimulate().find('div.dmn-table-wrapper').classes()

    expect(classes).toContain('hide-drd-button')
    expect(classes).toContain('hide-annotations')
  })

  it('keeps the "View DRD" button and annotations when enabled', () => {
    mockFetch()
    const classes = mountSimulate({ showDrdButton: true, showAnnotations: true }).find('div.dmn-table-wrapper').classes()

    expect(classes).not.toContain('hide-drd-button')
    expect(classes).not.toContain('hide-annotations')
  })

  it('uses the light theme while the deck is light', () => {
    mockFetch()

    expect(mountSimulate().find('.dmn-simulate').classes()).not.toContain('dmn-theme-dark')
  })

  it('follows the deck into the dark theme and keeps the values and the result', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()
    await fillInputs(wrapper, 'Spring', '6')

    document.documentElement.classList.add('dark')
    await nextTick()
    await settle()

    expect(wrapper.find('.dmn-simulate').classes()).toContain('dmn-theme-dark')
    expect(MockDmnViewer).toHaveBeenCalledTimes(2)
    expect(MockDmnViewer.mock.calls[1][0].drd.drdRenderer).toMatchObject({ defaultStrokeColor: '#e6e6e6' })
    expect(valueRow(wrapper)!.querySelector<HTMLInputElement>('input[name="Season"]')!.value).toBe('Spring')
    expect(resultCell(wrapper.element)).toBe('Stew')
    expect(ruleRowClasses(wrapper)).toEqual([[], [], ['sim-match']])
  })

  it('draws the simulation in the dark theme', () => {
    mockFetch()

    expect(mountSimulate({ theme: 'dark' }).find('.dmn-simulate').classes()).toContain('dmn-theme-dark')
  })

  describe('with a required decision', () => {
    const dinnerXml = readFileSync(resolve(process.cwd(), 'public/dinner.dmn'), 'utf-8')
    const BEVERAGES_VIEW = { type: 'decisionTable', element: { id: 'Decision_Beverages' } }

    beforeEach(() => {
      viewer.getViews.mockReturnValue([TABLE_VIEW, BEVERAGES_VIEW])
      MockDmnViewer.mockImplementation(function ({ container }: { container: HTMLElement }) {
        viewer.open.mockImplementation(async () => {
          container.innerHTML = `
            <div class="dmn-decision-table-container"><table>
              <thead><tr>
                <th class="index-column"></th>
                <th class="input-cell" data-col-id="Input_Dish"></th>
                <th class="input-cell" data-col-id="Input_Children"></th>
                <th class="output-cell"></th>
              </tr></thead>
              <tbody><tr><td></td></tr></tbody>
            </table></div>`
        })
        return viewer
      })
    })

    it('shows the required decision\'s answer in its column, and its own inputs in the data pill', async () => {
      mockFetch(dinnerXml)
      const wrapper = mountSimulate({ decisionId: 'Decision_Beverages' })
      await settle()

      const row = valueRow(wrapper)!
      expect([...row.querySelectorAll('input')].map(control => control.getAttribute('name'))).toEqual(['guestsWithChildren'])
      expect([...wrapper.element.querySelectorAll('.data-pill-var')].map(field => field.getAttribute('data-name'))).toEqual(['season', 'guestCount'])

      const season = wrapper.element.querySelector<HTMLInputElement>('.data-pill input[name="season"]')!
      season.value = 'Winter'
      season.dispatchEvent(new Event('input'))
      const guests = wrapper.element.querySelector<HTMLInputElement>('.data-pill input[name="guestCount"]')!
      guests.value = '6'
      guests.dispatchEvent(new Event('input'))
      await settle()

      expect(row.querySelector('.decision-value-answer')!.textContent).toBe('Roastbeef')
      expect(row.querySelector('.decision-value-answer')!.getAttribute('title')).toBe('From Dish')
    })
  })

  describe('Open', () => {
    beforeEach(mockModeler)

    it('offers Open on the tile instead of a fullscreen of its own', async () => {
      mockFetch()
      const wrapper = mountSimulate()
      await settle()

      expect(wrapper.find('button.sim-fullscreen').exists()).toBe(false)
      expect(wrapper.find('button[title="Open"]').exists()).toBe(true)
    })

    it('opens the dmn-js editor on the same table in Simulate, with the tile\'s values in the data pill', async () => {
      mockFetch()
      const wrapper = mountSimulate({ decisionId: 'Decision_Dish' })
      await settle()
      await fillInputs(wrapper, 'Fall', '8')

      await openWorkspace()

      expect(MockDmnModeler).toHaveBeenCalledOnce()
      expect(modeler.importXML).toHaveBeenCalledWith(exampleXml)
      const modes = [...document.body.querySelectorAll('.workspace-modes button')]
      expect(modes.map(mode => [mode.textContent, mode.getAttribute('aria-pressed')])).toEqual([['Model', 'false'], ['Simulate', 'true']])
      const pill = document.body.querySelector('.diagram-workspace .workspace-bottom-left .data-pill--workspace')!
      expect([...pill.querySelectorAll<HTMLInputElement>('input')].map(control => control.value)).toEqual(['Fall', '8'])
      expect([...workspace()!.querySelectorAll('tbody tr')].map(row => row.className)).toEqual(['sim-match', '', ''])
    })

    it('evaluates every edit of the table at once', async () => {
      mockFetch()
      const wrapper = mountSimulate()
      await settle()
      await fillInputs(wrapper, 'Fall', '8')
      await openWorkspace()

      modeler.saveXML.mockResolvedValue({ xml: exampleXml.replace('<text>"Fall"</text>', '<text>"Summer"</text>') })
      tableEdited()
      await settle()

      expect([...workspace()!.querySelectorAll('tbody tr')].map(row => row.className)).toEqual(['', '', ''])
    })

    it('hands the edited table back to the tile on Done, which simulates it', async () => {
      mockFetch()
      const wrapper = mountSimulate()
      await settle()
      await fillInputs(wrapper, 'Fall', '8')
      await openWorkspace()
      const editedXml = exampleXml.replace('"Spareribs"', '"Goulash"')
      modeler.saveXML.mockResolvedValue({ xml: editedXml })
      tableEdited()
      await settle()

      document.body.querySelector<HTMLButtonElement>('button[title="Back to the slide (Esc)"]')!.click()
      await settle()

      expect(workspace()).toBeNull()
      expect(viewer.importXML).toHaveBeenLastCalledWith(editedXml)
      expect(resultCell(wrapper.element)).toBe('Goulash')
    })

    it('takes a value changed in the workspace back to the tile', async () => {
      mockFetch()
      const wrapper = mountSimulate()
      await settle()
      await fillInputs(wrapper, 'Fall', '8')
      await openWorkspace()

      const season = document.body.querySelector<HTMLInputElement>('.diagram-workspace .data-pill input[name="Season"]')!
      season.value = 'Winter'
      season.dispatchEvent(new Event('input'))
      document.body.querySelector<HTMLButtonElement>('button[title="Back to the slide (Esc)"]')!.click()
      await settle()

      expect(valueRow(wrapper)!.querySelector<HTMLInputElement>('input[name="Season"]')!.value).toBe('Winter')
      expect(resultCell(wrapper.element)).toBe('Roastbeef')
    })

    it('puts the workspace on the dark table theme with theme="dark"', async () => {
      mockFetch()
      mountSimulate({ theme: 'dark' })
      await settle()

      await openWorkspace()

      expect(workspace()!.classList).toContain('dmn-theme-dark')
      expect(workspace()!.classList).toContain('diagram-theme-dark')
    })
  })

  it('destroys the viewer on unmount', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()

    wrapper.unmount()

    expect(viewer.destroy).toHaveBeenCalledOnce()
  })

  it('drops its card with frame="none"', async () => {
    const wrapper = mountSimulate({ frame: 'none' })

    expect(wrapper.classes()).toContain('diagram-tile--frameless')
    expect(wrapper.classes()).not.toContain('diagram-tile--card')
  })
})
