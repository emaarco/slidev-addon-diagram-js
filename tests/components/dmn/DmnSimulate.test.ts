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

// Stands in for the rows dmn-js renders when it opens a decision table.
function renderFakeDecisionTable(container: HTMLElement) {
  container.innerHTML = `
    <div class="tjs-table-container">
      <div class="dmn-decision-table-container">
        <table><tbody>${'<tr><td></td></tr>'.repeat(EXAMPLE_RULE_COUNT)}</tbody></table>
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

async function fillInputs(wrapper: VueWrapper, season: string, guests: string) {
  await wrapper.find('.sim-field input[type="text"]').setValue(season)
  await wrapper.find('.sim-field input[type="number"]').setValue(guests)
}

async function simulate(wrapper: VueWrapper, season: string, guests: string) {
  await fillInputs(wrapper, season, guests)
  await wrapper.find('form').trigger('submit')
  await flushPromises()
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
    expect(wrapper.find('form').exists()).toBe(false)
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

  it('derives one input control per decision-table input from the parsed model', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()

    expect(wrapper.findAll('.sim-field label').map(label => label.text())).toEqual(['Season', 'Number of Guests'])
    expect(wrapper.find('.sim-field input[type="number"]').attributes('placeholder')).toBe('integer')
  })

  it('suggests the listed values of an input and evaluates a value outside them', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()
    const seasonInput = wrapper.find('.sim-field input[type="text"]')

    const suggestions = wrapper.find(`datalist#${seasonInput.attributes('list')}`).findAll('option')
    expect(suggestions.map(option => option.attributes('value'))).toEqual(['Fall', 'Winter', 'Spring'])

    await simulate(wrapper, 'Summer', '6')

    expect(wrapper.find('.sim-result').text()).toContain('no matching rule')
  })

  it('simulates with empty inputs, which count as no value', async () => {
    mockFetch(catchAllSeasonXml)
    const wrapper = mountSimulate()
    await settle()
    expect(wrapper.find('button.sim-run').attributes('title')).toBe('Run the simulation (an empty input counts as no value)')

    await wrapper.find('.sim-field input[type="number"]').setValue('6')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(wrapper.find('.sim-result').text()).toContain('Dish = Stew')
  })

  it('evaluates the decision and shows the matched output', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()

    await simulate(wrapper, 'Fall', '8')

    const result = wrapper.find('.sim-result')
    expect(result.text()).toContain('Dish = Spareribs')
    expect(result.text()).toContain('Rule 1')
    expect(result.classes()).not.toContain('sim-result--miss')
  })

  it('highlights the reported rule in the table', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()

    await simulate(wrapper, 'Spring', '6')

    expect(ruleRowClasses(wrapper)).toEqual([[], [], ['sim-match']])
  })

  it('reports a miss when no rule matches', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()

    await simulate(wrapper, 'Winter', '20')

    const result = wrapper.find('.sim-result')
    expect(result.classes()).toContain('sim-result--miss')
    expect(result.text()).toContain('no matching rule')
    expect(ruleRowClasses(wrapper)).toEqual([[], [], []])
  })

  it('shows a broken hit policy as a warning text', async () => {
    const overlappingUniqueXml = exampleXml
      .replace('hitPolicy="FIRST"', 'hitPolicy="UNIQUE"')
      .replace('<text>"Spring"</text>', '<text>"Fall"</text>')
    mockFetch(overlappingUniqueXml)
    const wrapper = mountSimulate()
    await settle()

    await simulate(wrapper, 'Fall', '6')

    expect(wrapper.find('.sim-violation').text())
      .toBe('⚠ UNIQUE hit policy violated: 2 rules matched (expected at most one)')
  })

  it('clears a result as soon as an input changes', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()
    await simulate(wrapper, 'Fall', '8')

    await wrapper.find('.sim-field input[type="number"]').setValue('9')

    expect(wrapper.find('.sim-result').exists()).toBe(false)
    expect(ruleRowClasses(wrapper)).toEqual([[], [], []])
  })

  it('resets the inputs, the result and the highlighted rules', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()
    await simulate(wrapper, 'Fall', '8')

    await wrapper.find('button.sim-reset').trigger('click')

    expect(wrapper.find('.sim-result').exists()).toBe(false)
    expect(wrapper.findAll('.sim-field input').map(input => (input.element as HTMLInputElement).value)).toEqual(['', ''])
    expect(ruleRowClasses(wrapper)).toEqual([[], [], []])
  })

  it('shows an error and no form when the decision table cannot be found', async () => {
    viewer.getViews.mockReturnValue([{ type: 'drd' }])
    mockFetch()
    const wrapper = mountSimulate()
    await settle()

    expect(wrapper.text()).toContain('Failed to load DMN')
    expect(wrapper.find('form').exists()).toBe(false)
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
    expect(wrapper.findAll('.sim-field')).toHaveLength(2)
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

    expect((wrapper.find('.sim-field input[type="text"]').element as HTMLInputElement).value).toBe('Fall')
  })

  it('applies the font size and height to the table wrapper', async () => {
    mockFetch()
    const wrapper = mountSimulate({ fontSize: '14px', height: '300px' })
    const element = wrapper.find('div.dmn-table-wrapper').element as HTMLElement

    expect(element.style.getPropertyValue('--dmn-table-font-size')).toBe('14px')
    expect(wrapper.find<HTMLElement>('.diagram-modeler-preview').element.style.height).toBe('300px')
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

  it('follows the deck into the dark theme and keeps the simulated result', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()
    await simulate(wrapper, 'Spring', '6')

    document.documentElement.classList.add('dark')
    await nextTick()
    await settle()

    expect(wrapper.find('.dmn-simulate').classes()).toContain('dmn-theme-dark')
    expect(MockDmnViewer).toHaveBeenCalledTimes(2)
    expect(MockDmnViewer.mock.calls[1][0].drd.drdRenderer).toMatchObject({ defaultStrokeColor: '#e6e6e6' })
    expect(wrapper.find('.sim-result').text()).toContain('Rule 3')
    expect(ruleRowClasses(wrapper)).toEqual([[], [], ['sim-match']])
  })

  it('draws the simulation in the dark theme', () => {
    mockFetch()

    expect(mountSimulate({ theme: 'dark' }).find('.dmn-simulate').classes()).toContain('dmn-theme-dark')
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

    it('opens the dmn-js editor on the same table in Simulate, with the tile\'s values', async () => {
      mockFetch()
      const wrapper = mountSimulate({ decisionId: 'Decision_Dish' })
      await settle()
      await simulate(wrapper, 'Fall', '8')

      await openWorkspace()

      expect(MockDmnModeler).toHaveBeenCalledOnce()
      expect(modeler.importXML).toHaveBeenCalledWith(exampleXml)
      const modes = [...document.body.querySelectorAll('.workspace-modes button')]
      expect(modes.map(mode => [mode.textContent, mode.getAttribute('aria-pressed')])).toEqual([['Model', 'false'], ['Simulate', 'true']])
      const panel = document.body.querySelector('.diagram-workspace .decision-workspace-panel')!
      expect([...panel.querySelectorAll<HTMLInputElement>('.sim-field input')].map(input => input.value)).toEqual(['Fall', '8'])
      expect(panel.querySelector('.sim-result')!.textContent).toContain('Dish = Spareribs')
      expect([...workspace()!.querySelectorAll('tbody tr')].map(row => row.className)).toEqual(['sim-match', '', ''])
    })

    it('evaluates every edit of the table at once', async () => {
      mockFetch()
      const wrapper = mountSimulate()
      await settle()
      await fillInputs(wrapper, 'Fall', '8')
      await openWorkspace()

      modeler.saveXML.mockResolvedValue({ xml: exampleXml.replace('"Spareribs"', '"Goulash"') })
      tableEdited()
      await settle()

      expect(workspace()!.querySelector('.sim-result')!.textContent).toContain('Dish = Goulash')
    })

    it('hands the edited table back to the tile on Done, which simulates it', async () => {
      mockFetch()
      const wrapper = mountSimulate()
      await settle()
      await simulate(wrapper, 'Fall', '8')
      await openWorkspace()
      const editedXml = exampleXml.replace('"Spareribs"', '"Goulash"')
      modeler.saveXML.mockResolvedValue({ xml: editedXml })
      tableEdited()
      await settle()

      document.body.querySelector<HTMLButtonElement>('button[title="Back to the slide (Esc)"]')!.click()
      await settle()

      expect(workspace()).toBeNull()
      expect(viewer.importXML).toHaveBeenLastCalledWith(editedXml)
      expect(wrapper.find('.sim-result').text()).toContain('Dish = Goulash')
    })

    it('takes a value changed in the workspace back to the tile, without the old result', async () => {
      mockFetch()
      const wrapper = mountSimulate()
      await settle()
      await simulate(wrapper, 'Fall', '8')
      await openWorkspace()

      const season = document.body.querySelector<HTMLInputElement>('.decision-workspace-panel .sim-field input[type="text"]')!
      season.value = 'Winter'
      season.dispatchEvent(new Event('input'))
      document.body.querySelector<HTMLButtonElement>('button[title="Back to the slide (Esc)"]')!.click()
      await settle()

      expect((wrapper.find('.sim-field input[type="text"]').element as HTMLInputElement).value).toBe('Winter')
      expect(wrapper.find('.sim-result').exists()).toBe(false)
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
