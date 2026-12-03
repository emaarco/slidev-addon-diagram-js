import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('bpmn-js/lib/Viewer', async () => ({ default: (await import('./fakeBpmnJs')).FakeBpmnViewer }))

import { DiagramTheme } from '../../../src/shared/lib/DiagramTheme'
import { BpmnExploreNotation } from '../../../src/bpmn/BpmnExploreNotation'
import type { BpmnExploreViewer } from '../../../src/bpmn/BpmnExploreViewer'
import { bpmnJs } from './fakeBpmnJs'
import { fakeGroupedRegistry } from './fakeGroupedRegistry'

const DIMMED = 'bpmn-explore-dimmed'
const HIDDEN_GROUP = 'bpmn-explore-group'

// The whole process (inner 1000×500) in the 800×500 canvas, padded by 5%.
const OVERVIEW = { x: -50, y: -93.75, width: 1100, height: 687.5 }
// Group Order (100, 50, 300×200), padded and capped at 2×, centred on (250, 150).
const ORDER_SHOT = { x: 50, y: 25, width: 400, height: 250 }

function notation(options: Partial<ConstructorParameters<typeof BpmnExploreNotation>[0]> = {}) {
  return new BpmnExploreNotation({ onShown: vi.fn(), ...options })
}

async function showViewer(options?: Parameters<typeof notation>[0]): Promise<BpmnExploreViewer> {
  const viewer = await notation(options).createViewer(document.createElement('div')) as BpmnExploreViewer
  await viewer.show('<definitions/>')
  return viewer
}

describe('BpmnExploreNotation', () => {
  beforeEach(() => {
    bpmnJs.reset()
    bpmnJs.services = { elementRegistry: fakeGroupedRegistry() }
  })

  it('names its diagram kind BPMN', () => {
    expect(notation().kind).toBe('BPMN')
  })

  it('creates a viewer in the renderer colours of its theme', async () => {
    await showViewer({ theme: new DiagramTheme('dark') })

    expect(bpmnJs.lastViewer().options.bpmnRenderer).toEqual(new DiagramTheme('dark').rendererColors())
  })

  it('hands every viewer over once it has imported its diagram', async () => {
    const onShown = vi.fn()

    const viewer = await showViewer({ onShown })

    expect(bpmnJs.lastViewer().importXML).toHaveBeenCalledWith('<definitions/>')
    expect(onShown).toHaveBeenCalledWith(viewer)
  })
})

describe('BpmnExploreViewer', () => {
  beforeEach(() => {
    bpmnJs.reset()
    bpmnJs.services = { elementRegistry: fakeGroupedRegistry() }
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('hides every group and its caption', async () => {
    await showViewer()

    expect(bpmnJs.lastViewer().canvas.marked(HIDDEN_GROUP)).toEqual([
      'Group_Order', 'Group_Order_label', 'Group_Payment', 'Group_Payment_label', 'Group_Shipping', 'Group_Shipping_label',
    ])
  })

  it.each([['caption', 'Order'], ['id', 'Group_Order']])('frames a group named by its %s and dims what lies outside it', async (_, step) => {
    const viewer = await showViewer()

    const caption = viewer.focus(step, 0)

    expect(caption).toBe('Order')
    expect(bpmnJs.lastViewer().fittedViewbox()).toEqual(ORDER_SHOT)
    expect(bpmnJs.lastViewer().canvas.marked(DIMMED)).toEqual([
      'Event_End', 'Event_End_label', 'Flow_Check_Pay', 'Flow_Pay_End', 'Task_Pay', 'Task_Ship',
    ])
  })

  it('shows the whole process again for all', async () => {
    const viewer = await showViewer()
    viewer.focus('Order', 0)

    const caption = viewer.focus('all', 0)

    expect(caption).toBeNull()
    expect(bpmnJs.lastViewer().fittedViewbox()).toEqual(OVERVIEW)
    expect(bpmnJs.lastViewer().canvas.marked(DIMMED)).toEqual([])
  })

  it('keeps an element bright with its label, and a pool that encloses the group', async () => {
    const viewer = await showViewer()

    viewer.focus('Order', 0)

    const dimmed = bpmnJs.lastViewer().canvas.marked(DIMMED)
    expect(dimmed).not.toContain('Event_Start_label')
    expect(dimmed).not.toContain('Participant_Shop')
    expect(dimmed).toContain('Event_End_label')
  })

  it('fades what lies outside the group over the duration of the move, and at once with a jump', async () => {
    const container = document.createElement('div')
    const viewer = await notation().createViewer(container) as BpmnExploreViewer
    await viewer.show('<definitions/>')

    viewer.focus('Order', 0)
    expect(container.style.getPropertyValue('--bpmn-explore-transition')).toBe('0ms')

    viewer.focus('Payment', 450)
    expect(container.style.getPropertyValue('--bpmn-explore-transition')).toBe('450ms')
  })

  it('names a group the process lacks and leaves the view as it is', async () => {
    const viewer = await showViewer()
    viewer.focus('Order', 0)
    const viewboxCalls = bpmnJs.lastViewer().canvas.viewbox.mock.calls.length

    expect(() => viewer.focus('Delivery', 0)).toThrow('The process has no group "Delivery"')
    expect(bpmnJs.lastViewer().canvas.viewbox.mock.calls).toHaveLength(viewboxCalls)
    expect(bpmnJs.lastViewer().canvas.marked(DIMMED)).toHaveLength(6)
  })

  it('moves the camera over the given duration instead of jumping', async () => {
    const frames: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame))
    vi.stubGlobal('cancelAnimationFrame', () => {})
    const viewer = await showViewer()

    viewer.focus('Order', 600)
    expect(bpmnJs.lastViewer().fittedViewbox()).toBeUndefined()

    frames.shift()!(0)
    frames.shift()!(600)
    expect(bpmnJs.lastViewer().fittedViewbox()).toEqual(ORDER_SHOT)
  })

  it('keeps the group framed when the canvas is resized', async () => {
    const viewer = await showViewer()
    viewer.focus('Order', 0)
    bpmnJs.lastViewer().canvas.viewbox.mockClear()

    viewer.fit()

    expect(bpmnJs.lastViewer().canvas.resized).toHaveBeenCalled()
    expect(bpmnJs.lastViewer().fittedViewbox()).toEqual(ORDER_SHOT)
  })

  it('fits the whole process when no group is framed', async () => {
    const viewer = await showViewer()

    viewer.fit()

    expect(bpmnJs.lastViewer().fittedViewbox()).toEqual(OVERVIEW)
  })
})
