import type { RoutingDecision, SimulatedPath } from '@emaarco/bpmn-js-data-simulation'
import { lucideIcons } from '../shared/lib/lucideIcons'

interface Overlays {
  add(elementId: string, type: string, overlay: { position: { top: number; right: number }; scale: boolean; html: HTMLElement }): string
  remove(filter: { type: string }): void
}

interface Canvas {
  addMarker(elementId: string, marker: string): void
  removeMarker(elementId: string, marker: string): void
}

interface ElementRegistry {
  get(elementId: string): unknown
}

const OVERLAY_TYPE = 'path-gateway-notice'
const MARKER = 'path-gateway--undecided'

/**
 * The result of the path simulation is the marked path; where it stops, the gateway says why: a
 * gateway that waits for a variable or cannot decide gets an amber stroke and a marker whose tooltip gives the reason.
 */
export class GatewayNotices {
  private marked: string[] = []
  private readonly overlays: Overlays | undefined
  private readonly canvas: Canvas | undefined
  private readonly registry: ElementRegistry | undefined

  constructor(service: (name: string) => unknown, private readonly nameOf: (elementId: string) => string) {
    this.overlays = service('overlays') as Overlays | undefined
    this.canvas = service('canvas') as Canvas | undefined
    this.registry = service('elementRegistry') as ElementRegistry | undefined
  }

  show(path: SimulatedPath): void {
    this.clear()
    for (const [gatewayId, decision] of Object.entries(path.decisions)) {
      const reason = GatewayNotices.reasonOf(this.nameOf(gatewayId), decision)
      if (!reason) continue
      this.canvas?.addMarker(gatewayId, MARKER)
      this.marked.push(gatewayId)
      // On the gateway's top-right corner; bpmn.css centres the marker there at any zoom.
      this.overlays?.add(gatewayId, OVERLAY_TYPE, { position: { top: 0, right: 0 }, scale: false, html: GatewayNotices.markerElement(reason) })
    }
  }

  // A gateway deleted or renamed since (an edit, a new import) has no marker left to remove.
  clear(): void {
    this.marked.filter(gatewayId => this.registry?.get(gatewayId)).forEach(gatewayId => this.canvas?.removeMarker(gatewayId, MARKER))
    this.marked = []
    this.overlays?.remove({ type: OVERLAY_TYPE })
  }

  // Why the path stops here, in the words of the audience; null when the gateway decided.
  static reasonOf(gatewayName: string, decision: RoutingDecision): string | null {
    if (decision.missingVariables?.length) return `${gatewayName} needs ${decision.missingVariables.join(' and ')}`
    if (decision.stuckReason) return `${gatewayName} cannot decide: ${decision.stuckReason}`
    return null
  }

  private static markerElement(reason: string): HTMLElement {
    const marker = document.createElement('div')
    marker.className = 'path-gateway-notice'
    marker.tabIndex = 0
    marker.setAttribute('role', 'img')
    marker.setAttribute('aria-label', reason)
    marker.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${lucideIcons['triangle-alert']}</svg>`
    const tip = document.createElement('span')
    tip.className = 'path-gateway-notice-tip'
    tip.textContent = reason
    marker.append(tip)
    return marker
  }
}
