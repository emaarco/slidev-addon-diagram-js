import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SimulatedPath } from '@emaarco/bpmn-js-data-simulation'
import { GatewayNotices } from '../../../src/bpmn/GatewayNotices'

const NAMES: Record<string, string> = { Gateway_Credit: 'Credit OK?', Gateway_Extras: 'Extras?', Gateway_Approved: 'Approved?' }

function pathWith(decisions: SimulatedPath['decisions']): SimulatedPath {
  return { taken: [], skipped: [], decisions, measures: {} }
}

describe('GatewayNotices', () => {
  const overlays = { add: vi.fn(), remove: vi.fn() }
  const canvas = { addMarker: vi.fn(), removeMarker: vi.fn() }
  let elementIds: Set<string>
  let notices: GatewayNotices

  beforeEach(() => {
    vi.clearAllMocks()
    elementIds = new Set(Object.keys(NAMES))
    const elementRegistry = { get: (id: string) => (elementIds.has(id) ? { id } : undefined) }
    const services: Record<string, unknown> = { overlays, canvas, elementRegistry }
    notices = new GatewayNotices(name => services[name], id => NAMES[id] ?? id)
  })

  it('marks a gateway that waits for a variable and one that cannot decide, never one that decided', () => {
    notices.show(pathWith({
      Gateway_Credit: { flows: [], takenFlowIds: [], stuckReason: 'No variable found', missingVariables: ['orderTotal', 'creditworthy'] },
      Gateway_Extras: { flows: [], takenFlowIds: [], stuckReason: 'No condition is true' },
      Gateway_Approved: { flows: [], takenFlowIds: ['Flow_Yes'] },
    }))

    expect(canvas.addMarker.mock.calls).toEqual([['Gateway_Credit', 'path-gateway--undecided'], ['Gateway_Extras', 'path-gateway--undecided']])
    const labels = overlays.add.mock.calls.map(([, , overlay]) => (overlay.html as HTMLElement).getAttribute('aria-label'))
    expect(labels).toEqual(['Credit OK? needs orderTotal and creditworthy', 'Extras? cannot decide: No condition is true'])
  })

  it('puts the marker on the gateway\'s top-right corner, unscaled', () => {
    notices.show(pathWith({ Gateway_Credit: { flows: [], takenFlowIds: [], missingVariables: ['orderTotal'] } }))

    const [elementId, type, overlay] = overlays.add.mock.lastCall!
    expect([elementId, type]).toEqual(['Gateway_Credit', 'path-gateway-notice'])
    expect(overlay).toMatchObject({ position: { top: 0, right: 0 }, scale: false })
    expect(overlay.html.querySelector('.path-gateway-notice-tip').textContent).toBe('Credit OK? needs orderTotal')
    expect(overlay.html.tabIndex).toBe(0)
  })

  it('takes the markers of the last path away before it shows the next one, and on clear', () => {
    notices.show(pathWith({ Gateway_Credit: { flows: [], takenFlowIds: [], missingVariables: ['orderTotal'] } }))
    notices.show(pathWith({}))

    expect(canvas.removeMarker).toHaveBeenCalledWith('Gateway_Credit', 'path-gateway--undecided')
    expect(overlays.remove).toHaveBeenLastCalledWith({ type: 'path-gateway-notice' })

    canvas.removeMarker.mockClear()
    notices.clear()
    expect(canvas.removeMarker).not.toHaveBeenCalled()
  })

  it('lets go of a gateway an edit deleted or renamed, so the next path is marked again', () => {
    notices.show(pathWith({ Gateway_Credit: { flows: [], takenFlowIds: [], missingVariables: ['orderTotal'] } }))
    elementIds.delete('Gateway_Credit')
    canvas.removeMarker.mockImplementation((id: string) => {
      if (!elementIds.has(id)) throw new TypeError('Cannot read properties of undefined')
    })

    notices.show(pathWith({ Gateway_Extras: { flows: [], takenFlowIds: [], stuckReason: 'No condition is true' } }))

    expect(canvas.addMarker).toHaveBeenLastCalledWith('Gateway_Extras', 'path-gateway--undecided')
    expect(() => notices.clear()).not.toThrow()
    canvas.removeMarker.mockReset()
  })

  it('works on a diagram without overlays', () => {
    const plain = new GatewayNotices(() => undefined, id => id)

    expect(() => plain.show(pathWith({ Gateway_Credit: { flows: [], takenFlowIds: [], stuckReason: 'x' } }))).not.toThrow()
  })
})
