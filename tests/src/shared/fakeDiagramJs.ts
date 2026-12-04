import { vi } from 'vitest'

export interface FakeElement {
  id: string
  type?: string
  parent?: FakeElement
  [property: string]: unknown
}

/** The diagram-js services a DiagramJsSession reads, with a way to fire the diagram's events. */
export function fakeDiagramServices() {
  const listeners = new Map<string, ((event: any) => void)[]>()
  const root: FakeElement = { id: 'root' }
  let selected: FakeElement[] = []
  const services: Record<string, any> = {
    eventBus: {
      on: vi.fn((event: string, ...rest: any[]) => {
        const callback = rest[rest.length - 1]
        listeners.set(event, [...(listeners.get(event) ?? []), callback])
      }),
    },
    canvas: {
      viewbox: vi.fn(() => ({ x: 0, y: 0, scale: 1, outer: { width: 800, height: 600 }, inner: { x: 0, y: 0, width: 400, height: 200 } })),
      resized: vi.fn(),
      zoom: vi.fn(() => 1),
      getRootElement: vi.fn(() => root),
    },
    selection: {
      get: vi.fn(() => selected),
    },
  }
  function fire(event: string, payload: unknown = {}): void {
    listeners.get(event)?.forEach(listener => listener(payload))
  }
  function select(element: FakeElement | null): void {
    selected = element ? [element] : []
    fire('selection.changed', { newSelection: selected })
  }
  return { get: vi.fn((name: string) => services[name]), services, fire, select, root }
}
