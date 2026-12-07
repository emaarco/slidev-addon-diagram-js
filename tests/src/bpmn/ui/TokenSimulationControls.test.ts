import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import type { SimulationPanel, TokenSimulation, TrailStep } from '../../../../src/bpmn/TokenSimulation'
import TokenSimulationControls from '../../../../src/bpmn/ui/TokenSimulationControls.vue'
import { PillRoom } from '../../../../src/shared/lib/PillRoom'

enableAutoUnmount(afterEach)

// The controls' view of a simulation: its state as refs, its commands as spies.
function fakeSimulation() {
  const state = {
    active: ref(false),
    running: ref(false),
    paused: ref(false),
    speed: ref(1),
    canReset: ref(false),
    trail: ref<readonly TrailStep[]>([]),
    panel: ref<SimulationPanel | null>(null),
    hasVariables: ref(false),
  }
  const commands = {
    toggle: vi.fn(() => { state.active.value = !state.active.value }),
    playPause: vi.fn(),
    reset: vi.fn(),
    cycleSpeed: vi.fn(),
    togglePanel: vi.fn((panel: SimulationPanel) => { state.panel.value = state.panel.value === panel ? null : panel }),
    closePanel: vi.fn(() => { state.panel.value = null }),
    showVariablesIn: vi.fn((container: HTMLElement) => container.append(Object.assign(document.createElement('p'), { textContent: 'Process data' }))),
    hideVariables: vi.fn(),
  }
  return { ...state, ...commands, simulation: { ...state, ...commands } as unknown as TokenSimulation }
}

function mountControls(placement: 'tile' | 'workspace' = 'tile', provide: Record<symbol, unknown> = {}) {
  const fake = fakeSimulation()
  // A fragment: the islands sit side by side in the row they are mounted into.
  const wrapper = mount(TokenSimulationControls, { attachTo: document.body, props: { simulation: fake.simulation, placement }, global: { provide } })
  return { fake, wrapper }
}

describe('TokenSimulationControls.vue', () => {
  it('offers Simulate while the simulation is off, and nothing else', () => {
    const { wrapper } = mountControls()

    const simulate = wrapper.find('.token-simulation-switch')
    expect(simulate.text()).toBe('Simulate')
    expect(simulate.attributes()).toMatchObject({ 'aria-pressed': 'false', 'title': 'Simulate' })
    expect(wrapper.find('.token-simulation-controls').exists()).toBe(false)
    expect(wrapper.find('.token-simulation-frame').exists()).toBe(false)
  })

  it('switches the simulation on and shows Stop, its controls and the frame', async () => {
    const { fake, wrapper } = mountControls()

    await wrapper.find('.token-simulation-switch').trigger('click')

    expect(fake.toggle).toHaveBeenCalledOnce()
    const stop = wrapper.find('.token-simulation-switch')
    expect(stop.text()).toBe('Stop')
    expect(stop.attributes()).toMatchObject({ 'aria-pressed': 'true', 'title': 'Stop simulating' })
    expect(wrapper.find('.token-simulation-controls[role="group"]').exists()).toBe(true)
    expect(wrapper.find('.token-simulation-frame').exists()).toBe(true)
  })

  it('starts at the start event without a run, pauses a running one and resumes a paused one', async () => {
    const { fake, wrapper } = mountControls()
    fake.active.value = true
    await nextTick()
    const play = () => wrapper.find('.token-simulation-play')

    expect(play().attributes('title')).toBe('Start at the start event')
    await play().trigger('click')
    expect(fake.playPause).toHaveBeenCalledOnce()

    fake.running.value = true
    await nextTick()
    expect(play().attributes('title')).toBe('Pause')

    fake.paused.value = true
    await nextTick()
    expect(play().attributes('title')).toBe('Resume')
    expect(wrapper.find('.token-simulation-frame').classes()).toContain('is-paused')
  })

  it('resets only a run there is, and cycles the speed', async () => {
    const { fake, wrapper } = mountControls()
    fake.active.value = true
    await nextTick()
    const reset = wrapper.find('button[aria-label="Reset"]')
    expect(reset.attributes('disabled')).toBeDefined()

    fake.canReset.value = true
    fake.speed.value = 0.5
    await nextTick()
    await reset.trigger('click')
    await wrapper.find('.token-simulation-speed').trigger('click')

    expect(fake.reset).toHaveBeenCalledOnce()
    expect(fake.cycleSpeed).toHaveBeenCalledOnce()
    expect(wrapper.find('.token-simulation-speed').text()).toBe('½×')
  })

  it('opens the log with every step, the newest marked, and closes it with ×', async () => {
    const { fake, wrapper } = mountControls()
    fake.active.value = true
    await nextTick()
    const log = wrapper.find('button[aria-label="Log"]')

    await log.trigger('click')
    expect(log.attributes('aria-pressed')).toBe('true')
    expect(wrapper.find('.token-simulation-log-empty').text()).toBe('Nothing yet. ▶ starts at the start event.')

    fake.trail.value = [
      { number: 1, name: 'Order received', kind: 'event', color: '#123456' },
      { number: 2, name: 'Credit OK?', kind: 'gateway', color: '#123456' },
    ]
    await nextTick()
    const rows = wrapper.findAll('.token-simulation-log-row')
    expect(rows.map(row => row.text())).toEqual(['1Order received', '2Credit OK?'])
    expect(rows[1].classes()).toContain('is-current')
    expect(rows[1].find('path').exists()).toBe(true)

    await wrapper.find('.token-simulation-panel-close').trigger('click')
    expect(fake.closePanel).toHaveBeenCalledOnce()
    expect(wrapper.find('.token-simulation-log').exists()).toBe(false)
    expect(log.attributes('aria-pressed')).toBe('false')
  })

  it('offers the variables only with the data simulation, in the log\'s place', async () => {
    const { fake, wrapper } = mountControls()
    fake.active.value = true
    await nextTick()
    const variables = () => wrapper.find('button[aria-label="Variables"]')
    expect(variables().exists()).toBe(false)

    fake.hasVariables.value = true
    await nextTick()
    expect(variables().attributes()).toMatchObject({ 'title': 'Variables', 'aria-pressed': 'false' })
    await wrapper.find('button[aria-label="Log"]').trigger('click')
    await variables().trigger('click')

    expect(variables().attributes('aria-pressed')).toBe('true')
    expect(wrapper.find('button[aria-label="Log"]').attributes('aria-pressed')).toBe('false')
    expect(wrapper.find('.token-simulation-log').exists()).toBe(false)
    const body = wrapper.find('.token-simulation-variables .token-simulation-variables-body')
    expect(wrapper.find('.token-simulation-panel-title').text()).toBe('Variables')
    expect(fake.showVariablesIn).toHaveBeenCalledWith(body.element)
    expect(body.text()).toBe('Process data')

    await variables().trigger('click')
    expect(wrapper.find('.token-simulation-variables').exists()).toBe(false)
    expect(fake.hideVariables).toHaveBeenCalledOnce()
  })

  it('gives the variables back when the simulation is switched off', async () => {
    const { fake, wrapper } = mountControls()
    fake.active.value = true
    fake.hasVariables.value = true
    await nextTick()
    await wrapper.find('button[aria-label="Variables"]').trigger('click')

    fake.active.value = false
    await nextTick()

    expect(wrapper.find('.token-simulation-variables').exists()).toBe(false)
    expect(fake.hideVariables).toHaveBeenCalledOnce()
  })

  it('keeps the log while the simulation restarts by itself', async () => {
    const { fake, wrapper } = mountControls()
    fake.active.value = true
    await nextTick()
    await wrapper.find('button[aria-label="Log"]').trigger('click')

    fake.active.value = false
    await nextTick()
    fake.active.value = true
    await nextTick()
    expect(wrapper.find('.token-simulation-log').exists()).toBe(true)
  })

  it('names the keys in the workspace, where the modeler takes them, and not on a tile', async () => {
    const titles = async (placement: 'tile' | 'workspace') => {
      const { fake, wrapper } = mountControls(placement)
      fake.active.value = true
      fake.running.value = true
      await nextTick()
      return ['.token-simulation-switch', '.token-simulation-play', 'button[aria-label="Reset"]', 'button[aria-label="Log"]']
        .map(selector => wrapper.find(selector).attributes('title'))
    }

    expect(await titles('workspace')).toEqual(['Stop simulating (T)', 'Pause (Space)', 'Reset (R)', 'Log (L)'])
    expect(await titles('tile')).toEqual(['Stop simulating', 'Pause', 'Reset', 'Log'])
  })

  it('leaves Esc to the data pill\'s open drawer in the same row', async () => {
    const { fake, wrapper } = mountControls('workspace')
    fake.active.value = true
    await nextTick()
    await wrapper.find('button[aria-label="Log"]').trigger('click')
    const drawer = document.createElement('div')
    drawer.className = 'data-pill-drawer'
    wrapper.find('.token-simulation-switch').element.parentElement!.append(drawer)

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()

    expect(wrapper.find('.token-simulation-log').exists()).toBe(true)
    drawer.remove()
  })

  it('closes the variables with Esc in the workspace', async () => {
    const { fake, wrapper } = mountControls('workspace')
    fake.active.value = true
    fake.hasVariables.value = true
    await nextTick()
    await wrapper.find('button[aria-label="Variables"]').trigger('click')

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()

    expect(wrapper.find('.token-simulation-variables').exists()).toBe(false)
  })

  it('leaves Esc to a text field while typing, also inside a shadow root', async () => {
    const { fake, wrapper } = mountControls('workspace')
    fake.active.value = true
    fake.hasVariables.value = true
    await nextTick()
    await wrapper.find('button[aria-label="Variables"]').trigger('click')
    const host = document.createElement('div')
    document.body.append(host)
    const editor = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('textarea'))

    editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }))
    await nextTick()

    expect(wrapper.find('.token-simulation-variables').exists()).toBe(true)
    host.remove()
  })

  it('closes the log with Esc in the workspace before anything else takes the key', async () => {
    const { fake, wrapper } = mountControls('workspace')
    fake.active.value = true
    await nextTick()
    await wrapper.find('button[aria-label="Log"]').trigger('click')
    const later = vi.fn()
    document.addEventListener('keydown', later)

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()

    expect(wrapper.find('.token-simulation-log').exists()).toBe(false)
    expect(later).not.toHaveBeenCalled()
    document.removeEventListener('keydown', later)
  })

  it('takes its room at the bottom of a tile, and gives it back', () => {
    const room = new PillRoom()
    const measure = vi.spyOn(room, 'measure')
    const { wrapper } = mountControls('tile', { [PillRoom.key as symbol]: room })
    const button = wrapper.find('.token-simulation-switch').element

    expect(measure).toHaveBeenCalledWith(button)
    const release = vi.spyOn(room, 'release')
    wrapper.unmount()
    expect(release).toHaveBeenCalledWith(button)
  })
})
