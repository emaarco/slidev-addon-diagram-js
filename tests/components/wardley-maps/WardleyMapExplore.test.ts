import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { ref } from 'vue'

const { slide, renderer } = vi.hoisted(() => ({
  slide: {
    clicks: null as unknown as { value: number },
    register: vi.fn() as Mock<(key: string, info: { delta: number; max: number }) => void>,
    unregister: vi.fn() as Mock<(key: string) => void>,
  },
  renderer: {
    // Every explore call of the last modeler, in order, e.g. `enter cmp_cup_of_tea`.
    calls: [] as string[],
    containers: [] as HTMLElement[],
    destroyed: 0,
  },
}))

vi.mock('@slidev/client', () => ({
  onSlideEnter: () => {},
  useSlideContext: () => ({ $clicks: slide.clicks, $clicksContext: { register: slide.register, unregister: slide.unregister } }),
}))

const TEA_SHOP_NODES = [
  { id: 'cmp_cup_of_tea', label: 'Cup of Tea', type: 'component' },
  { id: 'cmp_hot_water', label: 'Hot Water', type: 'component' },
  { id: 'pipeline_kettle', label: 'Kettle', type: 'pipeline' },
  { id: 'cmp_kettle', label: 'Kettle', type: 'component' },
]

vi.mock('@miragon/wardley-renderer', () => ({
  Modeler: vi.fn(function (this: Record<string, unknown>, { container }: { container: HTMLElement }) {
    renderer.calls = []
    renderer.containers.push(container)
    const log = (name: string) => (...args: unknown[]) => { renderer.calls.push([name, ...args].join(' ')) }
    const services: Record<string, unknown> = {
      wardleyExplore: {
        nodes: () => TEA_SHOP_NODES,
        exit: log('exit'),
        enter: log('enter'),
        revealNeighbours: log('neighbours'),
        revealChain: log('chain'),
        showAll: log('all'),
      },
      selection: { select: log('select') },
      canvas: { resized: () => {} },
      wardleyImporter: { fitPlot: () => {} },
    }
    this.importDSL = vi.fn().mockResolvedValue({ warnings: [] })
    this.get = (name: string) => services[name]
    this.destroy = () => {
      renderer.destroyed++
      container.remove()
    }
  }),
}))

import WardleyMapExplore from '../../../components/wardley-maps/WardleyMapExplore.vue'

enableAutoUnmount(afterEach)

const STEPS = [
  { from: 'Cup of Tea', reveal: 'dependencies' },
  { from: 'Hot Water', reveal: 'dependencies', chain: true },
  'all',
]

async function settle() {
  for (let i = 0; i < 3; i++) {
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))
  }
}

async function mountRendered(props: Record<string, unknown> = {}): Promise<VueWrapper> {
  const wrapper = mount(WardleyMapExplore, {
    attachTo: document.body,
    props: { wardleyMapFilePath: 'tea-shop.owm', start: 'Cup of Tea', steps: STEPS, ...props },
  })
  const canvas = wrapper.find('.live-diagram-canvas').element
  Object.defineProperty(canvas, 'clientWidth', { value: 800, configurable: true })
  Object.defineProperty(canvas, 'clientHeight', { value: 400, configurable: true })
  await settle()
  return wrapper
}

// The explore calls of the last walk, without the selection reset that ends every walk.
function walkCalls(): string[] {
  const lastExit = renderer.calls.lastIndexOf('exit')
  return renderer.calls.slice(lastExit).filter(call => !call.startsWith('select'))
}

describe('WardleyMapExplore.vue', () => {
  beforeEach(() => {
    slide.clicks = ref(0)
    slide.register = vi.fn()
    slide.unregister = vi.fn()
    renderer.calls = []
    renderer.containers = []
    renderer.destroyed = 0
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, text: () => Promise.resolve('title Tea Shop') }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('is a roles scope, so the newly revealed components take the accent', async () => {
    const wrapper = await mountRendered()

    expect(wrapper.classes()).toContain('dj-scope')
  })

  it('shows only the start component before the first click', async () => {
    await mountRendered()

    expect(walkCalls()).toEqual(['exit', 'enter cmp_cup_of_tea'])
  })

  it('reveals one level, a whole chain or the whole map, step by step up to the current click', async () => {
    await mountRendered()

    slide.clicks.value = 3
    await settle()

    expect(walkCalls()).toEqual([
      'exit',
      'enter cmp_cup_of_tea',
      'neighbours cmp_cup_of_tea dependencies',
      'chain cmp_hot_water dependencies',
      'all',
    ])
  })

  it('walks again from the start on a click back', async () => {
    slide.clicks.value = 2
    await mountRendered()

    slide.clicks.value = 1
    await settle()

    expect(walkCalls()).toEqual(['exit', 'enter cmp_cup_of_tea', 'neighbours cmp_cup_of_tea dependencies'])
  })

  it('takes the component when a pipeline has the same name', async () => {
    await mountRendered({ start: 'Kettle' })

    expect(walkCalls()).toEqual(['exit', 'enter cmp_kettle'])
  })

  it('names a component the map lacks and leaves the view as it is', async () => {
    const wrapper = await mountRendered({ steps: [{ from: 'Milk', reveal: 'dependents' }] })
    renderer.calls = []

    slide.clicks.value = 1
    await settle()

    expect(wrapper.find('.wardley-map-explore-error').text()).toBe('The map has no component "Milk"')
    expect(renderer.calls).toEqual([])
  })

  it('keeps the slide container when a theme switch replaces the modeler', async () => {
    const wrapper = await mountRendered({ theme: 'light' })

    await wrapper.setProps({ theme: 'dark' })
    await settle()

    expect(renderer.destroyed).toBe(1)
    expect(renderer.containers).toHaveLength(2)
    expect(wrapper.find('.live-diagram-canvas').element.contains(renderer.containers[1])).toBe(true)
    expect(walkCalls()).toEqual(['exit', 'enter cmp_cup_of_tea'])
  })

  describe('slide clicks', () => {
    it('registers one click per step', async () => {
      await mountRendered()

      expect(slide.register).toHaveBeenCalledWith(expect.stringMatching(/^wardley-explore-steps-/), { delta: 0, max: 3 })
    })

    it('unregisters its clicks when it is unmounted', async () => {
      const wrapper = await mountRendered()

      wrapper.unmount()

      expect(slide.unregister).toHaveBeenCalledWith(slide.register.mock.calls[0][0])
    })

    it('registers no clicks without steps', async () => {
      await mountRendered({ steps: [] })

      expect(slide.register).not.toHaveBeenCalled()
      expect(walkCalls()).toEqual(['exit', 'enter cmp_cup_of_tea'])
    })
  })
})
