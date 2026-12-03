export interface ViewboxBounds {
  x: number
  y: number
  width: number
  height: number
}

export interface CanvasSize {
  width: number
  height: number
}

// Centre the bounds with a pad on every side, proportional to their shorter side: a pad from the longer side would take a
// wide and flat process a large share of the canvas height.
const DIAGRAM_PADDING_RATIO = 0.05

// Default cap on how far a diagram may be enlarged past its native pixel size.
// Overridable per call (surfaced as a component prop) via the maxScale arg.
const DEFAULT_MAX_SCALE = 2

/**
 * The viewbox that shows `bounds` in a canvas of `outer` size: padded, at most `maxScale` times the native size and
 * centred. Null when the bounds or the canvas have no size.
 */
export function fittedViewbox(
  bounds: ViewboxBounds,
  outer: CanvasSize,
  ratio: number = DIAGRAM_PADDING_RATIO,
  maxScale: number = DEFAULT_MAX_SCALE,
): ViewboxBounds | null {
  if (!bounds.width || !bounds.height || !outer.width || !outer.height) return null

  // 1. Pad the bounds proportionally on every side.
  const pad = Math.min(bounds.width, bounds.height) * ratio
  let x = bounds.x - pad
  let y = bounds.y - pad
  let width = bounds.width + pad * 2
  let height = bounds.height + pad * 2

  // 2. If fitting would enlarge past maxScale, clamp there, centred on the bounds.
  const fitScale = Math.min(outer.width / width, outer.height / height)
  if (fitScale > maxScale) {
    const cx = bounds.x + bounds.width / 2
    const cy = bounds.y + bounds.height / 2
    return {
      x: cx - outer.width / (2 * maxScale),
      y: cy - outer.height / (2 * maxScale),
      width: outer.width / maxScale,
      height: outer.height / maxScale,
    }
  }

  // 3. Expand the slacker axis to the outer aspect (bpmn-js otherwise anchors slack top-left).
  const outerAspect = outer.width / outer.height
  const boxAspect = width / height
  if (boxAspect < outerAspect) {
    const newWidth = height * outerAspect
    x -= (newWidth - width) / 2
    width = newWidth
  } else if (boxAspect > outerAspect) {
    const newHeight = width / outerAspect
    y -= (newHeight - height) / 2
    height = newHeight
  }

  return { x, y, width, height }
}
