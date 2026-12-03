import { Bounds } from './Bounds'
import { easeInOutCubic } from './utils/easeInOutCubic'
import type { ViewboxBounds } from './utils/fittedViewbox'

// The part of a diagram-js Canvas the animation needs: its viewbox, read and set.
interface ViewboxCanvas {
  viewbox(box?: ViewboxBounds): ViewboxBounds
}

/** Moves a diagram-js canvas to a viewbox, one animation frame at a time. A new move starts where the last one is. */
export class ViewboxAnimation {
  private frameId: number | undefined

  constructor(private readonly canvas: ViewboxCanvas) {}

  // Moves to `target` over `durationMs`; with 0 it jumps there.
  to(target: Bounds, durationMs: number): void {
    this.cancel()
    if (durationMs <= 0) {
      this.canvas.viewbox(target)
      return
    }
    const from = Bounds.of(this.canvas.viewbox())
    let startedAt: number | undefined
    const step = (now: number): void => {
      startedAt ??= now
      const progress = Math.min(1, (now - startedAt) / durationMs)
      this.canvas.viewbox(progress < 1 ? from.towards(target, easeInOutCubic(progress)) : target)
      this.frameId = progress < 1 ? requestAnimationFrame(step) : undefined
    }
    this.frameId = requestAnimationFrame(step)
  }

  cancel(): void {
    if (this.frameId !== undefined) cancelAnimationFrame(this.frameId)
    this.frameId = undefined
  }
}
