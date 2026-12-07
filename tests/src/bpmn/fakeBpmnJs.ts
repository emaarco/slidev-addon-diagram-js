import { vi } from 'vitest'

interface Viewbox {
  inner: { x: number; y: number; width: number; height: number }
  outer: { width: number; height: number }
}

const LARGE_DIAGRAM: Viewbox = {
  inner: { x: 0, y: 0, width: 1000, height: 500 },
  outer: { width: 800, height: 500 },
}

// The root element of every fake diagram: the process.
export const ROOT_ELEMENT = { id: 'Process_1' }

export const SMALL_DIAGRAM: Viewbox = {
  inner: { x: 0, y: 0, width: 100, height: 50 },
  outer: { width: 800, height: 500 },
}

export const bpmnJs = {
  viewers: [] as FakeBpmnDiagram[],
  modelers: [] as FakeBpmnDiagram[],
  viewbox: LARGE_DIAGRAM as Viewbox,
  savedXml: '<definitions>edited</definitions>' as string | undefined,
  importError: null as Error | null,
  // Further services every new diagram hands out, e.g. the path simulation.
  services: {} as Record<string, unknown>,

  reset(): void {
    this.viewers = []
    this.modelers = []
    this.viewbox = LARGE_DIAGRAM
    this.savedXml = '<definitions>edited</definitions>'
    this.importError = null
    this.services = {}
  },

  lastViewer(): FakeBpmnDiagram {
    return this.viewers[this.viewers.length - 1]
  },

  lastModeler(): FakeBpmnDiagram {
    return this.modelers[this.modelers.length - 1]
  },
}

export type FakeBpmnDiagram = ReturnType<typeof createFakeBpmnDiagram>

function createFakeBpmnDiagram(options: Record<string, any>) {
  const listeners = new Map<string, Array<(payload?: unknown) => void>>()
  const markers = new Map<string, Set<string>>()
  const canvas = {
    resized: vi.fn(),
    viewbox: vi.fn((box?: object) => (box ? undefined : bpmnJs.viewbox)),
    zoom: vi.fn(() => 1),
    getRootElement: vi.fn(() => ROOT_ELEMENT),
    addMarker: vi.fn((id: string, marker: string) => { markers.set(marker, (markers.get(marker) ?? new Set()).add(id)) }),
    removeMarker: vi.fn((id: string, marker: string) => { markers.get(marker)?.delete(id) }),
    // The ids that carry `marker`, sorted.
    marked: (marker: string): string[] => [...(markers.get(marker) ?? [])].sort(),
  }
  const transactionBoundaries = { show: vi.fn(), hide: vi.fn() }
  const eventBus = {
    on: vi.fn((event: string, listener: (payload?: unknown) => void) => {
      listeners.set(event, [...(listeners.get(event) ?? []), listener])
    }),
    off: vi.fn((event: string, listener: (payload?: unknown) => void) => {
      listeners.set(event, (listeners.get(event) ?? []).filter(other => other !== listener))
    }),
  }
  // The token simulation's speed, as its controls read it.
  const animation = { getAnimationSpeed: () => 1, setAnimationSpeed: vi.fn() }
  const selection = { get: vi.fn(() => []), select: vi.fn() }
  // The token simulation's switch: like the plugin, it tells the event bus.
  const toggleMode = {
    toggleMode: vi.fn((active: boolean) => listeners.get('tokenSimulation.toggleMode')?.forEach(listener => listener({ active }))),
  }
  const services: Record<string, unknown> = { animation, canvas, eventBus, selection, transactionBoundaries, toggleMode, ...bpmnJs.services }

  return {
    options,
    canvas,
    transactionBoundaries,
    toggleMode,
    selection,
    importXML: vi.fn(async (_xml: string) => {
      if (bpmnJs.importError) throw bpmnJs.importError
      return { warnings: [] }
    }),
    saveXML: vi.fn(async (_options?: object) => ({ xml: bpmnJs.savedXml })),
    destroy: vi.fn(),
    get: vi.fn((service: string) => services[service]),
    fire(event: string, payload?: unknown): void {
      listeners.get(event)?.forEach(listener => listener(payload))
    },
    fittedViewbox(): Record<string, number> | undefined {
      const setterCalls = canvas.viewbox.mock.calls.filter(([box]) => box !== undefined)
      return setterCalls[setterCalls.length - 1]?.[0] as Record<string, number> | undefined
    },
  }
}

export const FakeBpmnViewer = vi.fn(function (options: Record<string, any>) {
  const viewer = createFakeBpmnDiagram(options)
  bpmnJs.viewers.push(viewer)
  return viewer
})

export const FakeBpmnModeler = vi.fn(function (options: Record<string, any>) {
  const modeler = createFakeBpmnDiagram(options)
  bpmnJs.modelers.push(modeler)
  return modeler
})
