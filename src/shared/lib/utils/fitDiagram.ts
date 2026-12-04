import { fittedViewbox } from './fittedViewbox'

// The canvas px that islands over the canvas cover: on the left the workspace palette, at the bottom a tile's data pill.
interface CanvasInsets {
  left?: number
  bottom?: number
}

// Fits the whole diagram into the canvas (see fittedViewbox), clear of the `insets`: the diagram fits into the canvas
// right of the left inset and above the bottom one. Neither inset takes more than half the canvas.
// canvas: bpmn-js Canvas service (typed loosely to mirror existing call-sites).
export function fitDiagram(canvas: any, ratio?: number, maxScale?: number, insets: CanvasInsets = {}): void {
  const view = canvas.viewbox()
  if (!view?.inner || !view.outer) return
  const left = Math.min(Math.max(insets.left ?? 0, 0), view.outer.width / 2)
  const bottom = Math.min(Math.max(insets.bottom ?? 0, 0), view.outer.height / 2)
  const free = { width: view.outer.width - left, height: view.outer.height - bottom }
  const box = fittedViewbox(view.inner, free, ratio, maxScale)
  if (!box) return
  const diagramUnitsPerPx = box.width / free.width
  canvas.viewbox({
    x: box.x - left * diagramUnitsPerPx,
    y: box.y,
    width: box.width + left * diagramUnitsPerPx,
    height: box.height + bottom * diagramUnitsPerPx,
  })
}
