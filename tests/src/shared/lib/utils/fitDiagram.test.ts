import { describe, expect, it, vi } from 'vitest'

import { fitDiagram } from '../../../../../src/shared/lib/utils/fitDiagram'

type Box = { x: number; y: number; width: number; height: number }

function createCanvas(
  inner: Box | null,
  outer: { width: number; height: number } = { width: 1000, height: 1000 },
) {
  const viewbox = vi.fn(() => ({
    inner: inner ?? undefined,
    outer,
  }))
  return { viewbox, _setter: viewbox }
}

describe('fitDiagram', () => {
  it('matches the outer aspect (square outer / square padded box)', () => {
    // Padded box is 1100x1100, outer is 1000x1000 → no aspect expansion needed.
    const canvas = createCanvas({ x: 0, y: 0, width: 1000, height: 1000 })

    fitDiagram(canvas)

    expect(canvas._setter).toHaveBeenLastCalledWith({
      x: -50,
      y: -50,
      width: 1100,
      height: 1100,
    })
  })

  it('expands width to match a wider outer container, keeping the diagram centred', () => {
    // Inner is large enough that fitting does not trigger the clamp.
    const canvas = createCanvas(
      { x: 0, y: 0, width: 2000, height: 1000 },
      { width: 1000, height: 500 },
    )

    fitDiagram(canvas)

    // pad = 1000 * 0.05 = 50 (the shorter side). Padded box: x=-50 y=-50 w=2100 h=1100.
    // outerAspect 2, boxAspect 1.91 → expand width. newWidth = 1100 * 2 = 2200.
    // x shifts by -(2200-2100)/2 = -50 → x = -100.
    expect(canvas._setter).toHaveBeenLastCalledWith({
      x: -100,
      y: -50,
      width: 2200,
      height: 1100,
    })
  })

  it('expands height to match a taller outer container, keeping the diagram centred', () => {
    // Box aspect > outer aspect → height grows.
    const canvas = createCanvas(
      { x: 0, y: 0, width: 1000, height: 100 },
      { width: 500, height: 500 },
    )

    fitDiagram(canvas)

    // pad = 100 * 0.05 = 5 (the shorter side). Padded box: x=-5 y=-5 w=1010 h=110.
    // outerAspect 1, boxAspect 9.18. newHeight = 1010/1 = 1010.
    // y shifts by -(1010-110)/2 = -450 → y = -5 - 450 = -455.
    expect(canvas._setter).toHaveBeenLastCalledWith({
      x: -5,
      y: -455,
      width: 1010,
      height: 1010,
    })
  })

  it('clamps a tiny diagram at the default cap (2×) and centres it, instead of ballooning to fit', () => {
    // 36×36 in a 1500×500 card: padded fit ≈12×, capped at 2× native (~72px, not huge).
    const canvas = createCanvas(
      { x: 100, y: 100, width: 36, height: 36 },
      { width: 1500, height: 500 },
    )

    fitDiagram(canvas)

    // bbox centre (118,118); box = outer/2 = 750×250, origin (-257, -7).
    expect(canvas._setter).toHaveBeenLastCalledWith({
      x: -257,
      y: -7,
      width: 750,
      height: 250,
    })
  })

  it('honours an explicit maxScale argument (clamps at the given cap)', () => {
    // Same 36×36 in a 1500×500 card, but maxScale=1 → clamp at native (viewbox = outer).
    const canvas = createCanvas(
      { x: 100, y: 100, width: 36, height: 36 },
      { width: 1500, height: 500 },
    )

    fitDiagram(canvas, undefined, 1)

    // bbox centre (118,118); box = outer/1 = 1500×500, origin (-632, -132).
    expect(canvas._setter).toHaveBeenLastCalledWith({
      x: -632,
      y: -132,
      width: 1500,
      height: 500,
    })
  })

  it('enlarges a small-but-real diagram to fill the card (up to the cap)', () => {
    // Regression guard: a 560×224 process smaller than its 1000×500 pane must scale UP
    // to fill it — old MAX_SCALE=1 clamped to native 1× (width 1000); the 2× cap lets ~1.72 apply.
    const canvas = createCanvas(
      { x: 0, y: 0, width: 560, height: 224 },
      { width: 1000, height: 500 },
    )

    fitDiagram(canvas)

    // pad=11.2 → box 582.4×246.4. fitScale min(1.72, 2.03)=1.72 (<2, no clamp).
    // boxAspect 2.36 > outerAspect 2 → expand height to 582.4/2=291.2, y=-11.2-22.4=-33.6.
    expect(canvas._setter).toHaveBeenLastCalledWith({
      x: expect.closeTo(-11.2),
      y: expect.closeTo(-33.6),
      width: expect.closeTo(582.4),
      height: expect.closeTo(291.2),
    })

    // Genuinely enlarged: viewbox width 582.4 < outer 1000 → zoom ~1.72×, not native 1×.
    const [box] = canvas._setter.mock.calls.at(-1) as [Box]
    expect(box.width).toBeLessThan(1000)
  })

  it('honours an explicit ratio', () => {
    const canvas = createCanvas({ x: 0, y: 0, width: 1000, height: 1000 })

    fitDiagram(canvas, 0.1)

    // pad = 100. No aspect expansion (square outer).
    expect(canvas._setter).toHaveBeenLastCalledWith({
      x: -100,
      y: -100,
      width: 1200,
      height: 1200,
    })
  })

  it('does not call the viewbox setter when inner is missing', () => {
    const canvas = createCanvas(null)

    fitDiagram(canvas)

    expect(canvas._setter).toHaveBeenCalledTimes(1)
  })

  it('does not call the viewbox setter when inner has zero dimensions', () => {
    const canvas = createCanvas({ x: 0, y: 0, width: 0, height: 0 })

    fitDiagram(canvas)

    expect(canvas._setter).toHaveBeenCalledTimes(1)
  })

  it('does not call the viewbox setter when outer has zero dimensions', () => {
    const canvas = createCanvas(
      { x: 0, y: 0, width: 100, height: 100 },
      { width: 0, height: 0 },
    )

    fitDiagram(canvas)

    expect(canvas._setter).toHaveBeenCalledTimes(1)
  })

  it('fits right of a left inset and widens the viewbox over the inset', () => {
    const canvas = createCanvas({ x: 0, y: 0, width: 1000, height: 1000 }, { width: 1000, height: 500 })

    fitDiagram(canvas, undefined, undefined, { left: 200 })

    // Fitted into 800x500: x=-380 w=1760 h=1100; the 200px inset adds 200 * 1760 / 800 = 440 on the left.
    expect(canvas._setter).toHaveBeenLastCalledWith({ x: -820, y: -50, width: 2200, height: 1100 })
  })

  it('never lets the inset take more than half the canvas', () => {
    const wide = createCanvas({ x: 0, y: 0, width: 1000, height: 1000 }, { width: 1000, height: 500 })
    const capped = createCanvas({ x: 0, y: 0, width: 1000, height: 1000 }, { width: 1000, height: 500 })

    fitDiagram(wide, undefined, undefined, { left: 900 })
    fitDiagram(capped, undefined, undefined, { left: 500 })

    expect(wide._setter.mock.lastCall).toEqual(capped._setter.mock.lastCall)
  })

  it('fits above a bottom inset and lengthens the viewbox over it', () => {
    const canvas = createCanvas({ x: 0, y: 0, width: 1000, height: 1000 }, { width: 1000, height: 500 })

    fitDiagram(canvas, undefined, undefined, { bottom: 100 })

    // Fitted into 1000x400: x=-875 y=-50 w=2750 h=1100; the 100px inset adds 100 * 2750 / 1000 = 275 below.
    expect(canvas._setter).toHaveBeenLastCalledWith({ x: -875, y: -50, width: 2750, height: 1375 })
  })

  it('keeps a clamped diagram at its scale above the bottom inset', () => {
    const canvas = createCanvas({ x: 100, y: 100, width: 36, height: 36 }, { width: 1500, height: 500 })

    fitDiagram(canvas, undefined, 1, { bottom: 100 })

    // Centred at 1× in the free 1500x400 above the inset, which adds 100 diagram units below.
    expect(canvas._setter).toHaveBeenLastCalledWith({ x: -632, y: -82, width: 1500, height: 500 })
  })

  it('never lets the bottom inset take more than half the canvas', () => {
    const tall = createCanvas({ x: 0, y: 0, width: 1000, height: 1000 }, { width: 1000, height: 500 })
    const capped = createCanvas({ x: 0, y: 0, width: 1000, height: 1000 }, { width: 1000, height: 500 })

    fitDiagram(tall, undefined, undefined, { bottom: 400 })
    fitDiagram(capped, undefined, undefined, { bottom: 250 })

    expect(tall._setter.mock.lastCall).toEqual(capped._setter.mock.lastCall)
  })
})
