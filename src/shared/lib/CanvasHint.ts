const SVG_NS = 'http://www.w3.org/2000/svg'
// The ring's distance to the shape it surrounds.
const RING_MARGIN = 6

// The diagram-js element registry, as far as the hint reads it.
interface ElementRegistry {
  get(id: string): { width?: number, height?: number } | undefined
  getGraphics(id: string): SVGElement | undefined
}

/**
 * The dashed ring around the element the outline hovers. It is drawn into the element's own graphics: diagram-js draws an
 * outline only for a selection, and not every renderer draws one.
 */
export class CanvasHint {
  private ring: SVGRectElement | null = null

  show(registry: ElementRegistry, id: string | null): void {
    this.clear()
    const element = id ? registry.get(id) : undefined
    const graphics = id ? registry.getGraphics(id) : undefined
    if (!element || !graphics || element.width === undefined || element.height === undefined) return
    const ring = document.createElementNS(SVG_NS, 'rect')
    ring.setAttribute('class', 'workspace-hint-ring')
    ring.setAttribute('x', String(-RING_MARGIN))
    ring.setAttribute('y', String(-RING_MARGIN))
    ring.setAttribute('width', String(element.width + 2 * RING_MARGIN))
    ring.setAttribute('height', String(element.height + 2 * RING_MARGIN))
    ring.setAttribute('rx', String(RING_MARGIN))
    graphics.appendChild(ring)
    this.ring = ring
  }

  clear(): void {
    this.ring?.remove()
    this.ring = null
  }
}
