import { type CanvasSize, fittedViewbox, type ViewboxBounds } from './utils/fittedViewbox'

interface Point {
  readonly x: number
  readonly y: number
}

/** A rectangle on a diagram-js canvas: an element's shape, a group or the part of the diagram a viewbox shows. */
export class Bounds implements ViewboxBounds {
  private constructor(
    readonly x: number,
    readonly y: number,
    readonly width: number,
    readonly height: number,
  ) {}

  static of({ x, y, width, height }: ViewboxBounds): Bounds {
    return new Bounds(x, y, width, height)
  }

  get centre(): Point {
    return { x: this.x + this.width / 2, y: this.y + this.height / 2 }
  }

  contains(point: Point): boolean {
    return point.x >= this.x && point.x <= this.x + this.width
      && point.y >= this.y && point.y <= this.y + this.height
  }

  encloses(inner: Bounds): boolean {
    return this.contains(inner) && this.contains({ x: inner.x + inner.width, y: inner.y + inner.height })
  }

  // Whether the two share any point, edges included.
  overlaps(other: Bounds): boolean {
    return this.x <= other.x + other.width && other.x <= this.x + this.width
      && this.y <= other.y + other.height && other.y <= this.y + this.height
  }

  /** The viewbox that shows these bounds in a canvas of `canvas` size (see fittedViewbox); null without size. */
  fittedInto(canvas: CanvasSize, maxScale?: number): Bounds | null {
    const viewbox = fittedViewbox(this, canvas, undefined, maxScale)
    return viewbox && Bounds.of(viewbox)
  }

  /**
   * The bounds at `progress` (0 to 1) of a move from here to `target`. The size changes geometrically, so a zoom looks
   * even-paced; the centre moves in a straight line.
   */
  towards(target: Bounds, progress: number): Bounds {
    const width = this.width * (target.width / this.width) ** progress
    const height = this.height * (target.height / this.height) ** progress
    const centreX = this.centre.x + (target.centre.x - this.centre.x) * progress
    const centreY = this.centre.y + (target.centre.y - this.centre.y) * progress
    return new Bounds(centreX - width / 2, centreY - height / 2, width, height)
  }
}
