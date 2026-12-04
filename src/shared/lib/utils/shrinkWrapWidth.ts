// What a preview draws: the viewport of a live diagram-js viewer, or the SVG of a static render.
const DRAWN_DIAGRAM_SELECTOR = '.djs-container svg .viewport, .static-diagram-inner > svg'
// The bpmn.io watermark bpmn-js and dmn-js put in a live preview's bottom-right corner.
const WATERMARK_SELECTOR = '.bjs-powered-by'
// dmn-js' name box of the definitions, which a DRD preview shows in its top-left corner.
const DEFINITIONS_SELECTOR = '.dmn-definitions'

// The width (layout px) a preview shrinks to with `frame="none"`, so the tile's corners are the drawn diagram's
// corners. The margin left and right is the one above and below, so the refit keeps the diagram's scale; the
// `bottomInset` (layout px) a data pill takes below the diagram counts as no margin. Wider where a corner overlay beside
// the diagram needs it: the watermark bottom-right, a DRD's definitions box top-left. Both stay in their corner while the
// tile shrinks, so the drawn diagram keeps clear of them. Null when nothing is drawn yet or the diagram already fills the width.
export function shrinkWrapWidth(preview: HTMLElement, bottomInset = 0): number | null {
  const drawnDiagram = preview.querySelector(DRAWN_DIAGRAM_SELECTOR)
  if (!drawnDiagram || preview.offsetWidth === 0) return null
  const box = preview.getBoundingClientRect()
  const drawn = drawnSize(drawnDiagram)
  if (!box.width || !drawn.width || !drawn.height) return null
  // Slidev scales the slide with a transform: client rects are screen px, the tile's width is layout px.
  const screenPxPerLayoutPx = box.width / preview.offsetWidth
  const verticalMargin = Math.max(0, (box.height - bottomInset * screenPxPerLayoutPx - drawn.height) / 2)
  const diagramTop = box.top + verticalMargin
  const sideMargin = Math.max(
    verticalMargin,
    watermarkClearance(preview, box, diagramTop + drawn.height),
    definitionsClearance(preview, box, diagramTop),
  )
  const width = drawn.width + 2 * sideMargin
  if (width >= box.width - 1) return null
  return Math.ceil(width / screenPxPerLayoutPx) + 1
}

// An exported SVG letterboxes its viewBox in its own box (preserveAspectRatio meet); a viewport is its box.
function drawnSize(drawnDiagram: Element): { width: number, height: number } {
  const rect = drawnDiagram.getBoundingClientRect()
  const viewBox = drawnDiagram instanceof SVGSVGElement ? drawnDiagram.viewBox.baseVal : null
  if (!viewBox?.width || !viewBox.height) return { width: rect.width, height: rect.height }
  const aspect = viewBox.width / viewBox.height
  return { width: Math.min(rect.width, rect.height * aspect), height: Math.min(rect.height, rect.width / aspect) }
}

// How far the watermark reaches in from the preview's right edge: the drawn diagram stays left of it. Only a watermark
// that reaches up into the diagram's rows counts: one below them (beside a data pill) never meets the diagram.
function watermarkClearance(preview: HTMLElement, box: DOMRect, diagramBottom: number): number {
  const watermark = preview.querySelector(WATERMARK_SELECTOR)?.getBoundingClientRect()
  if (!watermark || watermark.top >= diagramBottom) return 0
  return Math.max(0, box.right - watermark.left)
}

// How far the definitions box reaches in from the preview's left edge: the drawn diagram stays right of it. Only a box
// that reaches down into the diagram's rows counts (the diagram keeps its scale and height when the tile shrinks), and
// a hidden one never does.
function definitionsClearance(preview: HTMLElement, box: DOMRect, diagramTop: number): number {
  const definitions = preview.querySelector(DEFINITIONS_SELECTOR)?.getBoundingClientRect()
  if (!definitions?.width || definitions.bottom <= diagramTop) return 0
  return Math.max(0, definitions.right - box.left)
}
