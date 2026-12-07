import { describe, expect, it } from 'vitest'
import { AccentScopeColors } from '../../../src/bpmn/AccentScopeColors'

type Scope = { element?: { type?: string }, parent?: Scope, colors?: { primary: string, auxiliary: string } }

function createColors(accent = '#123456') {
  const container = document.createElement('div')
  container.style.setProperty('--dj-accent', accent)
  document.body.append(container)
  const listeners = new Map<string, (event: { scope: Scope }) => void>()
  const eventBus = {
    on: (events: string | string[], _priority: number, listener: (event: { scope: Scope }) => void) => {
      for (const event of [events].flat()) listeners.set(event, listener)
    },
  }
  new AccentScopeColors(eventBus, { getContainer: () => container })
  const colorsOf = (scope: Scope) => {
    listeners.get('tokenSimulation.simulator.createScope')!({ scope })
    return scope.colors
  }
  return Object.assign(colorsOf, { fire: (event: string) => listeners.get(event)!({ scope: {} }) })
}

describe('AccentScopeColors', () => {
  it('colours the first process instance in the accent role of the canvas', () => {
    const colorsOf = createColors('#123456')

    expect(colorsOf({ element: { type: 'bpmn:Process' } })).toEqual({ primary: '#123456', auxiliary: '#FFFFFF' })
  })

  it('writes dark text on a light accent', () => {
    const colorsOf = createColors('#3AB9D5')

    expect(colorsOf({ element: { type: 'bpmn:Process' } })).toEqual({ primary: '#3AB9D5', auxiliary: '#1F2328' })
  })

  it('gives the next instances two greys, then the accent again', () => {
    const colorsOf = createColors()

    const primaries = [1, 2, 3, 4].map(() => colorsOf({ element: { type: 'bpmn:Process' } })!.primary)

    expect(primaries).toEqual(['#123456', '#6E7781', '#A8B0B9', '#123456'])
  })

  it.each(['tokenSimulation.resetSimulation', 'tokenSimulation.toggleMode'])('starts in the accent again after %s', (event) => {
    const colorsOf = createColors()
    colorsOf({ element: { type: 'bpmn:Process' } })

    colorsOf.fire(event)

    expect(colorsOf({ element: { type: 'bpmn:Process' } })!.primary).toBe('#123456')
  })

  it('keeps the parent\'s colours for a child scope and a grey for a message flow', () => {
    const colorsOf = createColors()
    const parent = { colors: { primary: '#ABCDEF', auxiliary: '#FFFFFF' } }

    expect(colorsOf({ parent })).toBe(parent.colors)
    expect(colorsOf({ element: { type: 'bpmn:MessageFlow' } })).toEqual({ primary: '#999999', auxiliary: '#FFFFFF' })
  })
})
