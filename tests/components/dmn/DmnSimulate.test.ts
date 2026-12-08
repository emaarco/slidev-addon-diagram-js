import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'

enableAutoUnmount(afterEach)

const { slideEnterCallbacks } = vi.hoisted(() => ({ slideEnterCallbacks: [] as Array<() => Promise<void> | void> }))

vi.mock('@slidev/client', () => ({
  onSlideEnter: (callback: () => void) => { slideEnterCallbacks.push(callback) },
}))

import DmnSimulate from '../../../components/dmn/DmnSimulate.vue'

// dmn-js renders the tables (tile: its Viewer, workspace: its Modeler) and @emaarco/dmn-js-simulation their simulation;
// a file without a diagram (DMNDI) opens on its table, which jsdom can render (a DRD needs SVG measuring).
const exampleXml = readFileSync(resolve(process.cwd(), 'demo/public/example.dmn'), 'utf-8').replace(/<dmndi:DMNDI>[\s\S]*<\/dmndi:DMNDI>/, '')
// The library evaluates once the input pauses (150 ms).
const INPUT_PAUSE_MS = 200

function mockFetch(xml = exampleXml) {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, text: () => Promise.resolve(xml) })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function mockFetchFailure() {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))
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

function workspace() {
  return document.body.querySelector('.diagram-workspace')
}

// The library's inputs in the bottom-left row of the tile, or of the workspace.
function inputsOf(root: ParentNode): HTMLElement | null {
  return root.querySelector('.decision-simulation-inputs .dmn-sim--inline')
}

async function enter(root: ParentNode, season: string, guests: string) {
  const inputs = inputsOf(root)!
  const select = inputs.querySelector<HTMLSelectElement>('select')!
  select.value = season
  select.dispatchEvent(new Event('change', { bubbles: true }))
  const number = inputs.querySelector<HTMLInputElement>('input')!
  number.value = guests
  number.dispatchEvent(new Event('input', { bubbles: true }))
  await new Promise(resolve => setTimeout(resolve, INPUT_PAUSE_MS))
  await settle()
}

function valuesOf(root: ParentNode): string[] {
  return [...inputsOf(root)!.querySelectorAll<HTMLInputElement | HTMLSelectElement>('select, input')].map(control => control.value)
}

function matchedRules(root: ParentNode): boolean[] {
  return [...root.querySelectorAll('.dmn-decision-table-container tbody tr')]
    .filter(row => row.querySelector('[data-row-id]'))
    .map(row => row.classList.contains('dmn-sim-match'))
}

async function openWorkspace() {
  document.body.querySelector<HTMLButtonElement>('.dmn-simulate button[title="Open"]')!.click()
  await settle()
}

async function closeWorkspace() {
  document.body.querySelector<HTMLButtonElement>('button[title="Back to the slide (Esc)"]')!.click()
  await settle()
}

describe('DmnSimulate.vue', () => {
  beforeEach(() => {
    slideEnterCallbacks.length = 0
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => document.body.replaceChildren())

  it('shows a loading state while the file is fetched', () => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise(() => {})))
    const wrapper = mountSimulate()

    expect(wrapper.text()).toContain('Loading DMN diagram...')
    expect(wrapper.find('.simulation-switch').exists()).toBe(false)
  })

  it('renders the decision table, simulated from the start: Stop, then the library\'s inputs', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()

    expect(matchedRules(wrapper.element)).toEqual([false, false, false])
    const stop = wrapper.find('.diagram-modeler-bottom-left .simulation-switch')
    expect(stop.text()).toBe('Stop')
    expect(stop.attributes('aria-pressed')).toBe('true')
    expect(wrapper.find('.simulation-frame').exists()).toBe(true)
    expect(inputsOf(wrapper.element)!.querySelectorAll('.dmn-sim-field-label')).toHaveLength(2)
    expect(wrapper.find('.decision-simulation-inputs').attributes('hidden')).toBeUndefined()
  })

  it('marks the matched rule in the accent and names the result and the rule', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()

    await enter(wrapper.element, 'Spring', '6')

    expect(matchedRules(wrapper.element)).toEqual([false, false, true])
    expect(inputsOf(wrapper.element)!.querySelector('.dmn-sim-result')!.textContent).toContain('Stew')
    expect(inputsOf(wrapper.element)!.querySelector('.dmn-sim-rule')!.textContent).toBe('Rule 3')
  })

  it('stops: no inputs, no marked rule, no frame; Simulate brings them back with the values', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()
    await enter(wrapper.element, 'Spring', '6')

    await wrapper.find('.simulation-switch').trigger('click')
    await settle()
    expect(wrapper.find('.simulation-switch').text()).toBe('Simulate')
    expect(inputsOf(wrapper.element)).toBeNull()
    expect(matchedRules(wrapper.element)).toEqual([false, false, false])
    expect(wrapper.find('.simulation-frame').exists()).toBe(false)

    await wrapper.find('.simulation-switch').trigger('click')
    await settle()
    expect(valuesOf(wrapper.element)).toEqual(['Spring', '6'])
    expect(matchedRules(wrapper.element)).toEqual([false, false, true])
  })

  it('shows an error and no Simulate when the decision table cannot be found', async () => {
    mockFetch()
    const wrapper = mountSimulate({ decisionId: 'Decision_Missing' })
    await settle()

    expect(wrapper.text()).toContain('Failed to load DMN')
    expect(wrapper.find('.simulation-switch').exists()).toBe(false)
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
    expect(wrapper.text()).toContain('Failed to load DMN')

    mockFetch()
    await enterSlide()

    expect(wrapper.text()).not.toContain('Failed to load DMN')
    expect(matchedRules(wrapper.element)).toHaveLength(3)
  })

  it('does not fetch or render again when the slide is entered after mounting', async () => {
    const fetchMock = mockFetch()
    const wrapper = mountSimulate()
    await settle()
    await enter(wrapper.element, 'Fall', '8')

    await enterSlide()

    expect(fetchMock).toHaveBeenCalledOnce()
    expect(valuesOf(wrapper.element)).toEqual(['Fall', '8'])
  })

  it('fetches and draws once when the slide is entered while the file is still loading', async () => {
    const fetchMock = mockFetch()
    const wrapper = mountSimulate()

    await enterSlide()

    expect(fetchMock).toHaveBeenCalledOnce()
    expect(wrapper.findAll('.dmn-decision-table-container')).toHaveLength(1)
  })

  it('applies the font size and height to the table wrapper', () => {
    const wrapper = mountSimulate({ fontSize: '16px', height: '420px' })

    expect(wrapper.attributes('style')).toContain('--dmn-table-font-size: 16px')
    expect(wrapper.attributes('style')).toContain('height: 420px')
  })

  it('hides the "View DRD" button and annotations by default', () => {
    const wrapper = mountSimulate()

    expect(wrapper.classes()).toContain('hide-drd-button')
    expect(wrapper.classes()).toContain('hide-annotations')
  })

  it('keeps the "View DRD" button and annotations when enabled', () => {
    const wrapper = mountSimulate({ showDrdButton: true, showAnnotations: true })

    expect(wrapper.classes()).not.toContain('hide-drd-button')
    expect(wrapper.classes()).not.toContain('hide-annotations')
  })

  it('follows the deck into the dark theme and keeps the values and the result', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()
    await enter(wrapper.element, 'Fall', '8')

    document.documentElement.classList.add('dark')
    await settle()
    await settle()

    try {
      expect(wrapper.classes()).toContain('dmn-theme-dark')
      expect(wrapper.classes()).toContain('diagram-theme-dark')
      expect(valuesOf(wrapper.element)).toEqual(['Fall', '8'])
      expect(matchedRules(wrapper.element)).toEqual([true, false, false])
    } finally {
      document.documentElement.classList.remove('dark')
    }
  })

  describe('Open', () => {
    it('opens the dmn-js editor on the same table with the simulation on and the tile\'s values, without a mode switch', async () => {
      mockFetch()
      const wrapper = mountSimulate({ decisionId: 'Decision_Dish' })
      await settle()
      await enter(wrapper.element, 'Fall', '8')

      await openWorkspace()

      expect(workspace()!.querySelector('.workspace-modes')).toBeNull()
      const stop = workspace()!.querySelector('.workspace-bottom-left .simulation-switch')!
      expect(stop.textContent!.trim()).toBe('Stop')
      expect(valuesOf(workspace()!)).toEqual(['Fall', '8'])
      expect(matchedRules(workspace()!)).toEqual([true, false, false])
    })

    it('opens with the simulation off when the tile was stopped', async () => {
      mockFetch()
      const wrapper = mountSimulate()
      await settle()
      await wrapper.find('.simulation-switch').trigger('click')

      await openWorkspace()

      expect(workspace()!.querySelector('.workspace-bottom-left .simulation-switch')!.textContent!.trim()).toBe('Simulate')
      expect(inputsOf(workspace()!)).toBeNull()
    })

    it('takes a value changed in the workspace back to the tile on Done', async () => {
      mockFetch()
      const wrapper = mountSimulate()
      await settle()
      await enter(wrapper.element, 'Fall', '8')
      await openWorkspace()

      await enter(workspace()!, 'Winter', '8')
      await closeWorkspace()

      expect(workspace()).toBeNull()
      expect(valuesOf(wrapper.element)).toEqual(['Winter', '8'])
      expect(matchedRules(wrapper.element)).toEqual([false, true, false])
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

  it('takes the controls away with the tile', async () => {
    mockFetch()
    const wrapper = mountSimulate()
    await settle()

    wrapper.unmount()

    expect(document.body.querySelector('.dmn-sim--inline')).toBeNull()
  })

  it('drops its card with frame="none"', async () => {
    const wrapper = mountSimulate({ frame: 'none' })

    expect(wrapper.classes()).toContain('diagram-tile--frameless')
    expect(wrapper.classes()).not.toContain('diagram-tile--card')
  })
})
