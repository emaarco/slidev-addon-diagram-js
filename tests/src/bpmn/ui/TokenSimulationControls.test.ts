import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import type { TokenSimulation, TrailStep } from '../../../../src/bpmn/TokenSimulation'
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
  }
  const commands = {
    toggle: vi.fn(() => { state.active.value = !state.active.value }),
    playPause: vi.fn(),
    reset: vi.fn(),
    cycleSpeed: vi.fn(),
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

    await wrapper.find('.token-simulation-log-close').trigger('click')
    expect(wrapper.find('.token-simulation-log').exists()).toBe(false)
    expect(log.attributes('aria-pressed')).toBe('false')
  })

  it('keeps the log while the simulation restarts by itself, and closes it on Stop', async () => {
    const { fake, wrapper } = mountControls()
    fake.active.value = true
    await nextTick()
    await wrapper.find('button[aria-label="Log"]').trigger('click')

    fake.active.value = false
    await nextTick()
    fake.active.value = true
    await nextTick()
    expect(wrapper.find('.token-simulation-log').exists()).toBe(true)

    await wrapper.find('.token-simulation-switch').trigger('click')
    await wrapper.find('.token-simulation-switch').trigger('click')
    expect(wrapper.find('.token-simulation-log').exists()).toBe(false)
  })

  it('names T in the workspace, where the modeler takes the key', () => {
    const { wrapper } = mountControls('workspace')

    expect(wrapper.find('.token-simulation-switch').attributes('title')).toBe('Simulate (T)')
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
