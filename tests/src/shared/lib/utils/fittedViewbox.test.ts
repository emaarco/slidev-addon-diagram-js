import { describe, expect, it } from 'vitest'

import { fittedViewbox } from '../../../../../src/shared/lib/utils/fittedViewbox'

describe('fittedViewbox', () => {
  it('frames a part of the diagram away from the origin, padded and centred on it', () => {
    // A group at (400, 200), 300×100, in a 600×300 canvas. pad = 300 * 0.05 = 15 → box (385, 185) 330×130,
    // fit 1.82× (under the 2× cap). Box aspect 2.54 > canvas aspect 2 → height grows to 165, centred: y = 167.5.
    const box = fittedViewbox({ x: 400, y: 200, width: 300, height: 100 }, { width: 600, height: 300 })

    expect(box).toEqual({ x: 385, y: 167.5, width: 330, height: 165 })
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
