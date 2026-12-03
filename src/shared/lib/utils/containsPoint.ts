import type { ViewboxBounds } from './fittedViewbox'

export function containsPoint(bounds: ViewboxBounds, point: { x: number, y: number }): boolean {
  return point.x >= bounds.x && point.x <= bounds.x + bounds.width
    && point.y >= bounds.y && point.y <= bounds.y + bounds.height
}
