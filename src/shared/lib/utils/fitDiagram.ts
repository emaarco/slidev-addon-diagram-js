import { fittedViewbox } from './fittedViewbox'

// Fits the whole diagram into the canvas (see fittedViewbox).
// canvas: bpmn-js Canvas service (typed loosely to mirror existing call-sites).
export function fitDiagram(canvas: any, ratio?: number, maxScale?: number): void {
  const view = canvas.viewbox()
  if (!view?.inner || !view.outer) return
  const box = fittedViewbox(view.inner, view.outer, ratio, maxScale)
  if (box) canvas.viewbox(box)
}
