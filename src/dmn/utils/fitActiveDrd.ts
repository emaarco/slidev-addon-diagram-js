import { fitDiagram } from '../../shared/lib/utils/fitDiagram'

const NATIVE_SIZE_SCALE = 1

export function fitActiveDrd(dmnJs: any, leftInset = 0, bottomInset = 0): void {
  const canvas = dmnJs.getActiveViewer?.()?.get?.('canvas', false)
  if (!canvas) return
  canvas.resized()
  fitDiagram(canvas, undefined, NATIVE_SIZE_SCALE, { left: leftInset, bottom: bottomInset })
}
