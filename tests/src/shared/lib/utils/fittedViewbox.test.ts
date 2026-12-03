import { describe, expect, it } from 'vitest'

import { fittedViewbox } from '../../../../../src/shared/lib/utils/fittedViewbox'

describe('fittedViewbox', () => {
  it('frames a part of the diagram away from the origin, padded and centred on it', () => {
    // A group at (400, 200), 300×100, in a 600×300 canvas. pad = 100 * 0.05 = 5 → box (395, 195) 310×110,
    // fit 1.94× (under the 2× cap). Box aspect 2.82 > canvas aspect 2 → height grows to 155, centred: y = 172.5.
    const box = fittedViewbox({ x: 400, y: 200, width: 300, height: 100 }, { width: 600, height: 300 })

    expect(box).toEqual({ x: 395, y: 172.5, width: 310, height: 155 })
  })

  it('pads by the shorter side, so a wide and flat process fills a wide and flat canvas', () => {
    // 1000×200 in a 1000×250 canvas. pad = 200 * 0.05 = 10 → box (-10, -10) 1020×220, fit 0.98× by the width.
    // Box aspect 4.64 > canvas aspect 4 → height grows to 255, centred: y = -27.5.
    const box = fittedViewbox({ x: 0, y: 0, width: 1000, height: 200 }, { width: 1000, height: 250 })

    expect(box).toEqual({ x: -10, y: -27.5, width: 1020, height: 255 })
  })

  it('takes the padding ratio and the scale cap it is given', () => {
    // 100×100 at (0, 0) in a 1000×1000 canvas with ratio 0 and cap 4: the fit (10×) clamps at 4×.
    const box = fittedViewbox({ x: 0, y: 0, width: 100, height: 100 }, { width: 1000, height: 1000 }, 0, 4)

    expect(box).toEqual({ x: -75, y: -75, width: 250, height: 250 })
  })

  it('has no box for bounds or a canvas without size', () => {
    expect(fittedViewbox({ x: 0, y: 0, width: 0, height: 0 }, { width: 800, height: 400 })).toBeNull()
    expect(fittedViewbox({ x: 0, y: 0, width: 100, height: 50 }, { width: 0, height: 0 })).toBeNull()
  })
})
