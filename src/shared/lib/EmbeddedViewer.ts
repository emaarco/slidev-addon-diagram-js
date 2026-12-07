import type { LiveNotation, LiveViewer } from './notation'

const CONTAINER_WAIT_TIMEOUT_MS = 5000

/**
 * Owns one live diagram-js viewer inside a slide container.
 *
 * Slidev preloads hidden slides with zero-size containers and calls both onMounted
 * and onSlideEnter, so `show` may be called repeatedly: it waits for the container
 * to get a size, renders each source once, refits on resize, and resolves `false`
 * when the container stays hidden so a later call can retry. Every fit keeps the bottom inset free (`keepBottomFree`).
 * A tile takes no keys (its Open button is the keyboard path), so its diagram-js canvas is no tab stop; a click still
 * focuses it, and `LiveDiagram` draws no ring for that.
 */
export class EmbeddedViewer {
  private viewer: LiveViewer | null = null
  private shownSource: string | null = null
  private pendingRender: Promise<boolean> | null = null
  private resizeObserver: ResizeObserver | null = null
  private destroyed = false
  private bottomInset = 0

  constructor(private readonly notation: LiveNotation) {}

  async show(container: HTMLElement, source: string): Promise<boolean> {
    while (this.pendingRender) await this.pendingRender
    if (source === this.shownSource) return true

    this.pendingRender = this.render(container, source)
    try {
      return await this.pendingRender
    } finally {
      this.pendingRender = null
    }
  }

  // The px at the bottom of the container a tile's data pill takes: the diagram fits above them, refitted at once.
  keepBottomFree(inset: number): void {
    if (inset === this.bottomInset) return
    this.bottomInset = inset
    if (this.shownSource !== null) this.viewer?.fit?.(inset)
  }

  destroy(): void {
    this.destroyed = true
    this.discardViewer()
  }

  private async render(container: HTMLElement, source: string): Promise<boolean> {
    if (!await this.waitForSize(container)) return false

    this.discardViewer()
    this.viewer = await this.notation.createViewer(container)
    await this.viewer.show(source)
    if (this.destroyed) {
      this.discardViewer()
      return false
    }

    this.leaveTabOrder(container)
    this.viewer.fit?.(this.bottomInset)
    this.shownSource = source
    this.refitOnResize(container)
    return true
  }

  // After `show`: dmn-js creates a view's canvas only when it opens the view.
  private leaveTabOrder(container: HTMLElement): void {
    container.querySelectorAll('.djs-container > svg[tabindex]').forEach(canvas => canvas.setAttribute('tabindex', '-1'))
  }

  private waitForSize(container: HTMLElement): Promise<boolean> {
    const deadline = Date.now() + CONTAINER_WAIT_TIMEOUT_MS
    return new Promise((resolve) => {
      const check = () => {
        if (this.destroyed) resolve(false)
        else if (container.clientWidth > 0 && container.clientHeight > 0) resolve(true)
        else if (Date.now() > deadline) resolve(false)
        else requestAnimationFrame(check)
      }
      check()
    })
  }

  private refitOnResize(container: HTMLElement): void {
    if (typeof ResizeObserver === 'undefined') return

    let lastSize = ''
    this.resizeObserver = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width)
      const height = Math.round(entry.contentRect.height)
      const size = `${width}x${height}`
      if (width === 0 || height === 0 || size === lastSize) return
      lastSize = size
      this.viewer?.fit?.(this.bottomInset)
    })
    this.resizeObserver.observe(container)
  }

  private discardViewer(): void {
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    this.viewer?.destroy()
    this.viewer = null
    this.shownSource = null
  }
}
