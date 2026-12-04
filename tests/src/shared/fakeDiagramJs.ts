import { vi } from 'vitest'

export interface FakeElement {
  id: string
  type?: string
  parent?: FakeElement
  [property: string]: unknown
}

/** The diagram-js services a DiagramJsSession reads, with a way to fire the diagram's events. */
export function fakeDiagramServices(elements: FakeElement[] = []) {
  const listeners = new Map<string, ((event: any) => void)[]>()
  const root: FakeElement = { id: 'root' }
  let selected: FakeElement[] = []
  let shownRoot = root
  const drawn = new Map<string, SVGGElement>()
  // Each element's SVG group, made on first use.
  function graphics(id: string): SVGGElement {
    if (!drawn.has(id)) drawn.set(id, document.createElementNS('http://www.w3.org/2000/svg', 'g'))
    return drawn.get(id)!
  }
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
      getRootElement: vi.fn(() => shownRoot),
      setRootElement: vi.fn((plane: FakeElement) => { shownRoot = plane }),
      findRoot: vi.fn((element: FakeElement) => (element.plane as FakeElement | undefined) ?? root),
    },
    selection: {
      get: vi.fn(() => selected),
      select: vi.fn((element: FakeElement) => select(element)),
    },
    elementRegistry: {
      get: vi.fn((id: string) => [root, ...elements].find(element => element.id === id)),
      getGraphics: vi.fn((id: string) => graphics(id)),
      filter: vi.fn((match: (element: FakeElement) => boolean) => [root, ...elements].filter(match)),
    },
  }
  function fire(event: string, payload: unknown = {}): void {
    listeners.get(event)?.forEach(listener => listener(payload))
  }
  function select(element: FakeElement | null): void {
    selected = element ? [element] : []
    fire('selection.changed', { newSelection: selected })
  }
  return { get: vi.fn((name: string) => services[name]), services, fire, select, root, graphics }
}
