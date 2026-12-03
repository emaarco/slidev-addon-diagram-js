import type { ViewboxBounds } from './fittedViewbox'

/**
 * The viewbox at `progress` (0 to 1) of a move from `from` to `to`. The size changes geometrically, so a zoom looks
 * even-paced; the centre moves in a straight line.
 */
export function interpolateViewbox(from: ViewboxBounds, to: ViewboxBounds, progress: number): ViewboxBounds {
  const width = from.width * (to.width / from.width) ** progress
  const height = from.height * (to.height / from.height) ** progress
  const centreX = from.x + from.width / 2 + (to.x + to.width / 2 - from.x - from.width / 2) * progress
  const centreY = from.y + from.height / 2 + (to.y + to.height / 2 - from.y - from.height / 2) * progress
  return { x: centreX - width / 2, y: centreY - height / 2, width, height }
}
