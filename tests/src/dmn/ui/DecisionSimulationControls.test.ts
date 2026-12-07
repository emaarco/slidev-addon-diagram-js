import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import type { DecisionSimulation } from '../../../../src/dmn/DecisionSimulation'
import DecisionSimulationControls from '../../../../src/dmn/ui/DecisionSimulationControls.vue'

enableAutoUnmount(afterEach)

// The controls' view of a simulation: its state as refs, the element the library renders into, toggle as a spy.
function fakeSimulation({ available = true, active = false } = {}) {
  const inputsHost = document.createElement('div')
  const state = { available: ref(available), active: ref(active), inputsHost, toggle: vi.fn() }
  return { ...state, simulation: state as unknown as DecisionSimulation }
}

function mountControls(fake: ReturnType<typeof fakeSimulation>, placement: 'tile' | 'workspace' = 'tile') {
  return mount(DecisionSimulationControls, { attachTo: document.body, props: { simulation: fake.simulation, placement } })
}

describe('DecisionSimulationControls.vue', () => {
  it('offers Simulate first, and switches through the simulation', async () => {
    const fake = fakeSimulation()
    const wrapper = mountControls(fake)

    const simulate = wrapper.find('.simulation-switch')
    expect(simulate.text()).toBe('Simulate')
    await simulate.trigger('click')

    expect(fake.toggle).toHaveBeenCalledOnce()
  })

  it('offers no Simulate while the open view cannot be simulated', () => {
    const wrapper = mountControls(fakeSimulation({ available: false }))

    expect(wrapper.find('.simulation-switch').exists()).toBe(false)
  })

  it('moves the element the library renders into into its island, and takes it out again', () => {
    const fake = fakeSimulation({ active: true })
    const wrapper = mountControls(fake, 'workspace')

    const island = wrapper.find('.decision-simulation-inputs')
    expect(island.classes()).toContain('simulation--workspace')
    expect(fake.inputsHost.parentElement).toBe(island.element)

    wrapper.unmount()
    expect(fake.inputsHost.isConnected).toBe(false)
  })

  it('hides the island while the simulation is off or the view cannot be simulated', async () => {
    const fake = fakeSimulation({ active: false })
    const wrapper = mountControls(fake)
    const island = () => wrapper.find('.decision-simulation-inputs')
    expect(island().attributes('hidden')).toBeDefined()

    fake.active.value = true
    await nextTick()
    expect(island().attributes('hidden')).toBeUndefined()
    expect(wrapper.find('.simulation-switch').text()).toBe('Stop')

    fake.available.value = false
    await nextTick()
    expect(island().attributes('hidden')).toBeDefined()
  })
})
