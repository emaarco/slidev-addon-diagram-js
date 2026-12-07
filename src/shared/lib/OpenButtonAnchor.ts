// The tile's Open button is 22px high (ToolbarButton).
const OPEN_BUTTON_HEIGHT = 22
// Its distance to the right end of the row it sits in.
const ROW_END_GAP = 6

export interface OpenButtonPlace {
  readonly top: string
  readonly right: string
}

/**
 * A preview that draws a head row of its own (a decision table's name and hit policy) puts the tile's Open button into
 * that row instead of the corner above it: the viewer announces the row's box from its container with a DOM event
 * that bubbles up to the tile's preview, where `DiagramModeler` listens. Null puts Open back into the corner.
 */
export class OpenButtonAnchor {
  static readonly event = 'diagram-js-open-button-anchor'

  static announce(from: HTMLElement, row: DOMRect | null): void {
    from.dispatchEvent(new CustomEvent<DOMRect | null>(OpenButtonAnchor.event, { bubbles: true, detail: row }))
  }

  static rowOf(event: Event): DOMRect | null {
    return (event as CustomEvent<DOMRect | null>).detail ?? null
  }

  // Open centred on the row, near its right end, in the preview's layout px (Slidev scales the slide with a transform).
  static placeIn(preview: HTMLElement, row: DOMRect): OpenButtonPlace | null {
    const box = preview.getBoundingClientRect()
    if (!box.width || !preview.offsetWidth || !row.height) return null
    const screenPxPerLayoutPx = box.width / preview.offsetWidth
    const top = (row.top - box.top) / screenPxPerLayoutPx + (row.height / screenPxPerLayoutPx - OPEN_BUTTON_HEIGHT) / 2
    // A row that reaches past the preview (a long name) keeps Open inside it.
    const right = Math.max(0, (box.right - row.right) / screenPxPerLayoutPx) + ROW_END_GAP
    return { top: `${Math.round(top)}px`, right: `${Math.round(right)}px` }
  }
}
