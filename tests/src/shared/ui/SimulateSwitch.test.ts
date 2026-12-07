import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { PillRoom } from '../../../../src/shared/lib/PillRoom'
import SimulateSwitch from '../../../../src/shared/ui/SimulateSwitch.vue'

enableAutoUnmount(afterEach)

function mountSwitch(props: Record<string, unknown>, provide: Record<symbol, unknown> = {}) {
  return mount(SimulateSwitch, { attachTo: document.body, props: { active: false, ...props }, global: { provide } })
}

describe('SimulateSwitch.vue', () => {
  it('offers Simulate while off, without a frame', () => {
    const wrapper = mountSwitch({})

    const button = wrapper.find('.simulation-switch')
    expect(button.text()).toBe('Simulate')
    expect(button.attributes()).toMatchObject({ 'aria-pressed': 'false', 'title': 'Simulate', 'aria-label': 'Simulate' })
    expect(wrapper.find('.simulation-frame').exists()).toBe(false)
  })

  it('shows Stop and the frame while on, muted while paused', async () => {
    const wrapper = mountSwitch({ active: true })

    expect(wrapper.find('.simulation-switch').text()).toBe('Stop')
    expect(wrapper.find('.simulation-switch').attributes('aria-pressed')).toBe('true')
    expect(wrapper.find('.simulation-frame').classes()).not.toContain('is-paused')

    await wrapper.setProps({ paused: true })
    expect(wrapper.find('.simulation-frame').classes()).toContain('is-paused')
  })

  it('asks to toggle on a click', async () => {
    const wrapper = mountSwitch({})

    await wrapper.find('.simulation-switch').trigger('click')

    expect(wrapper.emitted('toggle')).toHaveLength(1)
  })

  it('names its key in the title, and is 32px in the workspace', () => {
    const wrapper = mountSwitch({ placement: 'workspace', shortcut: 'T' })

    expect(wrapper.find('.simulation-switch').attributes('title')).toBe('Simulate (T)')
    expect(wrapper.find('.simulation-switch').classes()).toContain('simulation--workspace')
  })

  it('takes its room at the bottom of a tile, and gives it back when it goes', () => {
    const pillRoom = new PillRoom()
    const wrapper = mountSwitch({}, { [PillRoom.key as symbol]: pillRoom })
    const button = wrapper.find('.simulation-switch').element as HTMLElement
    Object.defineProperty(button.parentElement, 'clientHeight', { value: 200 })
    Object.defineProperty(button, 'offsetTop', { value: 170 })
    pillRoom.measure(button)

    expect(pillRoom.height.value).toBe(30)
    wrapper.unmount()
    expect(pillRoom.height.value).toBe(0)
  })
})
