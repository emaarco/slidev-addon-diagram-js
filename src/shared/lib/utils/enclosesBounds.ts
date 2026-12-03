import type { ViewboxBounds } from './fittedViewbox'

export function enclosesBounds(outer: ViewboxBounds, inner: ViewboxBounds): boolean {
  return inner.x >= outer.x && inner.x + inner.width <= outer.x + outer.width
    && inner.y >= outer.y && inner.y + inner.height <= outer.y + outer.height
}
