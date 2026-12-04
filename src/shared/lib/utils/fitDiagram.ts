import { fittedViewbox } from './fittedViewbox'

// Fits the whole diagram into the canvas (see fittedViewbox). `leftInset` is the width on the left that islands over the
// canvas cover (the workspace palette): the diagram fits into the canvas right of it.
// canvas: bpmn-js Canvas service (typed loosely to mirror existing call-sites).
export function fitDiagram(canvas: any, ratio?: number, maxScale?: number, leftInset = 0): void {
  const view = canvas.viewbox()
  if (!view?.inner || !view.outer) return
  const inset = Math.min(Math.max(leftInset, 0), view.outer.width / 2)
  const free = { width: view.outer.width - inset, height: view.outer.height }
  const box = fittedViewbox(view.inner, free, ratio, maxScale)
  if (!box) return
  const insetInDiagram = inset * (box.width / free.width)
  canvas.viewbox({ ...box, x: box.x - insetInDiagram, width: box.width + insetInDiagram })
}
