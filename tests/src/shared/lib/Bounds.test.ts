import { describe, expect, it } from 'vitest'

import { Bounds } from '../../../../src/shared/lib/Bounds'

const GROUP = Bounds.of({ x: 100, y: 50, width: 300, height: 200 })

describe('Bounds', () => {
  it('contains the points inside it and on its edge', () => {
    expect(GROUP.contains({ x: 250, y: 150 })).toBe(true)
    expect(GROUP.contains({ x: 400, y: 250 })).toBe(true)
    expect(GROUP.contains({ x: 401, y: 150 })).toBe(false)
  })

  it('encloses bounds that lie wholly inside it', () => {
    expect(Bounds.of({ x: 50, y: 20, width: 800, height: 450 }).encloses(GROUP)).toBe(true)
    expect(Bounds.of({ x: 150, y: 20, width: 800, height: 450 }).encloses(GROUP)).toBe(false)
  })

  it('has its centre halfway across', () => {
    expect(GROUP.centre).toEqual({ x: 250, y: 150 })
  })

  it('frames itself in a canvas: padded, at most maxScale times its size and centred', () => {
    // pad = 300 * 0.05 = 15 → (85, 35) 330×230; the fit (1000 / 330 ≈ 3×) clamps at 2×, centred on (250, 150).
    const shot = GROUP.fittedInto({ width: 800, height: 500 }, 2)

    expect(shot).toEqual(Bounds.of({ x: 50, y: 25, width: 400, height: 250 }))
  })

  it('cannot be framed without size', () => {
    expect(Bounds.of({ x: 0, y: 0, width: 0, height: 0 }).fittedInto({ width: 800, height: 500 })).toBeNull()
  })

  it('moves towards a target: the size geometrically, the centre in a straight line', () => {
    const overview = Bounds.of({ x: 0, y: 0, width: 1000, height: 500 })
    const shot = Bounds.of({ x: 400, y: 200, width: 250, height: 125 })

    const halfway = overview.towards(shot, 0.5)

    // Width sqrt(1000 * 250) = 500, height sqrt(500 * 125) = 250; centre halfway between (500, 250) and (525, 262.5).
    expect(halfway.width).toBeCloseTo(500)
    expect(halfway.height).toBeCloseTo(250)
    expect(halfway.centre.x).toBeCloseTo(512.5)
    expect(halfway.centre.y).toBeCloseTo(256.25)
    expect(overview.towards(shot, 1)).toEqual(shot)
  })

  it('overlaps another box that shares a point, edges included', () => {
    const team = Bounds.of({ x: 0, y: 0, width: 100, height: 50 })

    expect(team.overlaps(Bounds.of({ x: 100, y: 50, width: 10, height: 10 }))).toBe(true)
    expect(team.overlaps(Bounds.of({ x: 90, y: -20, width: 40, height: 30 }))).toBe(true)
    expect(team.overlaps(Bounds.of({ x: 101, y: 0, width: 10, height: 10 }))).toBe(false)
  })
})
