import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { ref } from 'vue'

vi.mock('bpmn-js/lib/Viewer', async () => ({ default: (await import('../../src/bpmn/fakeBpmnJs')).FakeBpmnViewer }))

const { slide } = vi.hoisted(() => ({
  slide: {
    clicks: null as unknown as { value: number },
    renderContext: null as unknown as { value: string },
    nav: null as unknown as { value: { isPrintMode: boolean } },
    register: vi.fn() as Mock<(key: string, info: { delta: number; max: number }) => void>,
    unregister: vi.fn() as Mock<(key: string) => void>,
  },
}))

vi.mock('@slidev/client', () => ({
  onSlideEnter: () => {},
  useSlideContext: () => ({
    $clicks: slide.clicks,
    $clicksContext: { register: slide.register, unregister: slide.unregister },
    $renderContext: slide.renderContext,
    $nav: slide.nav,
  }),
}))

import BpmnExplore from '../../../components/bpmn/BpmnExplore.vue'
import { bpmnJs } from '../../src/bpmn/fakeBpmnJs'
import { fakeGroupedRegistry } from '../../src/bpmn/fakeGroupedRegistry'

enableAutoUnmount(afterEach)

const DIMMED = 'bpmn-explore-dimmed'
// The whole process and group Order in the fake's 800×500 canvas (see BpmnExploreNotation.test.ts).
const OVERVIEW = { x: -50, y: -93.75, width: 1100, height: 687.5 }
const ORDER_SHOT = { x: 50, y: 25, width: 400, height: 250 }
// Group Payment (500, 50, 300×200), centred on (650, 150).
const PAYMENT_SHOT = { x: 450, y: 25, width: 400, height: 250 }

// One shot per group, left to right.
const STEPS = ['Order', 'Shipping', 'Payment']

let pendingFrames: FrameRequestCallback[]

async function settle() {
  for (let i = 0; i < 3; i++) {
    await flushPromises()
    await new Promise(resolve => setTimeout(resolve, 0))
  }
}

async function mountRendered(props: Record<string, unknown> = {}): Promise<VueWrapper> {
  const wrapper = mount(BpmnExplore, {
    attachTo: document.body,
    props: { bpmnFilePath: 'order.bpmn', steps: STEPS, ...props },
  })
  const canvas = wrapper.find('.live-diagram-canvas').element
  Object.defineProperty(canvas, 'clientWidth', { value: 800, configurable: true })
  Object.defineProperty(canvas, 'clientHeight', { value: 500, configurable: true })
  await settle()
  return wrapper
}

async function click(to: number): Promise<void> {
  slide.clicks.value = to
  await settle()
}

function viewbox() {
  return bpmnJs.lastViewer().fittedViewbox()
}

function cameraTransition(wrapper: VueWrapper): string {
  return (wrapper.find('.live-diagram-canvas').element as HTMLElement).style.getPropertyValue('--bpmn-explore-transition')
}

function dimmed(): string[] {
  return bpmnJs.lastViewer().canvas.marked(DIMMED)
}

function stubReducedMotion(reduce: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce && query === '(prefers-reduced-motion: reduce)' }))
}

describe('BpmnExplore.vue', () => {
  beforeEach(() => {
    bpmnJs.reset()
    bpmnJs.services = { elementRegistry: fakeGroupedRegistry() }
    slide.clicks = ref(0)
    slide.renderContext = ref('slide')
    slide.nav = ref({ isPrintMode: false })
    slide.register = vi.fn()
    slide.unregister = vi.fn()
    pendingFrames = []
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => pendingFrames.push(frame))
    vi.stubGlobal('cancelAnimationFrame', () => {})
    stubReducedMotion(false)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, text: () => Promise.resolve('<definitions/>') }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows the whole process before the first click, without a caption line', async () => {
    const wrapper = await mountRendered()

    expect(viewbox()).toEqual(OVERVIEW)
    expect(dimmed()).toEqual([])
    expect(wrapper.find('.bpmn-explore-caption').exists()).toBe(false)
  })

  it('frames one group per click, with its caption below the diagram', async () => {
    const wrapper = await mountRendered({ transition: 0 })

    await click(1)
    expect(viewbox()).toEqual(ORDER_SHOT)
    expect(dimmed()).toContain('Task_Pay')
    expect(wrapper.find('.bpmn-explore-caption').text()).toBe('Order')

    await click(3)
    expect(viewbox()).toEqual(PAYMENT_SHOT)
    expect(wrapper.find('.bpmn-explore-caption').text()).toBe('Payment')
  })

  it('shows the whole process again on a click back to the start', async () => {
    const wrapper = await mountRendered({ transition: 0 })
    await click(1)

    await click(0)

    expect(viewbox()).toEqual(OVERVIEW)
    expect(dimmed()).toEqual([])
    expect(wrapper.find('.bpmn-explore-caption').exists()).toBe(false)
  })

  it('names a group by its caption or its id, and shows the whole process for all', async () => {
    const wrapper = await mountRendered({ transition: 0, steps: ['Payment', 'Group_Order', 'all'] })

    await click(1)
    expect(viewbox()).toEqual(PAYMENT_SHOT)

    await click(2)
    expect(viewbox()).toEqual(ORDER_SHOT)

    await click(3)
    expect(viewbox()).toEqual(OVERVIEW)
    expect(wrapper.find('.bpmn-explore-caption').exists()).toBe(false)
  })

  it('keeps the last shot when the slide has more clicks than shots', async () => {
    await mountRendered({ transition: 0, steps: ['Order'] })

    await click(2)

    expect(viewbox()).toEqual(ORDER_SHOT)
  })

  it('names a group the process lacks below the diagram', async () => {
    const wrapper = await mountRendered({ transition: 0, steps: ['Delivery'] })

    await click(1)

    expect(wrapper.find('.bpmn-explore-error').text()).toBe('The process has no group "Delivery"')
    expect(viewbox()).toEqual(OVERVIEW)
  })

  it('frames the current shot again when a theme switch replaces the viewer', async () => {
    const wrapper = await mountRendered({ transition: 0, theme: 'light' })
    await click(1)

    await wrapper.setProps({ theme: 'dark' })
    await settle()

    expect(bpmnJs.viewers).toHaveLength(2)
    expect(viewbox()).toEqual(ORDER_SHOT)
  })

  describe('camera', () => {
    it('moves to the next shot over the transition on the slide', async () => {
      await mountRendered({ transition: 600 })

      await click(1)
      expect(viewbox()).toEqual(OVERVIEW)

      pendingFrames.shift()!(0)
      pendingFrames.shift()!(600)
      expect(viewbox()).toEqual(ORDER_SHOT)
    })

    it('jumps to the shot of the click the slide opens at', async () => {
      slide.clicks.value = 1
      const wrapper = await mountRendered({ transition: 600 })

      expect(viewbox()).toEqual(ORDER_SHOT)
      expect(cameraTransition(wrapper)).toBe('0ms')
    })

    it.each([
      ['in the slide overview', () => { slide.renderContext.value = 'overview' }],
      ['in the export', () => { slide.nav.value = { isPrintMode: true } }],
      ['when the system asks for reduced motion', () => stubReducedMotion(true)],
    ])('jumps to the shot %s', async (_, arrange) => {
      arrange()
      const wrapper = await mountRendered({ transition: 600 })

      await click(1)

      expect(viewbox()).toEqual(ORDER_SHOT)
      expect(cameraTransition(wrapper)).toBe('0ms')
    })
  })

  describe('slide clicks', () => {
    it('registers one click per step', async () => {
      await mountRendered({ steps: ['Order', 'all'] })

      expect(slide.register).toHaveBeenCalledWith(expect.stringMatching(/^bpmn-explore-shots-/), { delta: 0, max: 2 })
    })

    it('registers no clicks without steps and shows the whole process', async () => {
      const wrapper = await mountRendered({ steps: [] })

      expect(slide.register).not.toHaveBeenCalled()
      expect(viewbox()).toEqual(OVERVIEW)
      expect(wrapper.find('.bpmn-explore-caption').exists()).toBe(false)
    })

    it('unregisters its clicks when it is unmounted', async () => {
      const wrapper = await mountRendered()

      wrapper.unmount()

      expect(slide.unregister).toHaveBeenCalledWith(slide.register.mock.calls[0][0])
    })
  })
})
