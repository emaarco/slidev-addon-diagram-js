import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Bounds } from '../../../../src/shared/lib/Bounds'
import { ViewboxAnimation } from '../../../../src/shared/lib/ViewboxAnimation'

type Box = { x: number; y: number; width: number; height: number }

// A canvas that shows the last viewbox it was given.
function createCanvas(initial: Box) {
  let current = initial
  return {
    viewbox: vi.fn((box?: Box) => {
      if (box) current = box
      return current
    }),
    get current() { return current },
  }
}

// Animation frames that run only when a test calls `runFrame(time)`.
let pendingFrames: Map<number, FrameRequestCallback>
let nextFrameId: number

function runFrame(time: number): void {
  const frames = [...pendingFrames.values()]
  pendingFrames.clear()
  frames.forEach(frame => frame(time))
}

const OVERVIEW = Bounds.of({ x: 0, y: 0, width: 1000, height: 500 })
const GROUP = Bounds.of({ x: 400, y: 200, width: 250, height: 125 })

describe('ViewboxAnimation', () => {
  beforeEach(() => {
    pendingFrames = new Map()
    nextFrameId = 1
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => {
      const id = nextFrameId++
      pendingFrames.set(id, frame)
      return id
    })
    vi.stubGlobal('cancelAnimationFrame', (id: number) => pendingFrames.delete(id))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('moves to the target at once without a duration', () => {
    const canvas = createCanvas(OVERVIEW)

    new ViewboxAnimation(canvas).to(GROUP, 0)

    expect(canvas.current).toEqual(GROUP)
    expect(pendingFrames.size).toBe(0)
  })

  it('moves from the current view to the target over the duration', () => {
    const canvas = createCanvas(OVERVIEW)

    new ViewboxAnimation(canvas).to(GROUP, 600)
    runFrame(1000)
    expect(canvas.current).toEqual(OVERVIEW)

    runFrame(1600)
    expect(canvas.current).toEqual(GROUP)
    expect(pendingFrames.size).toBe(0)
  })

  it('zooms at an even pace: halfway, the size is the geometric mean and the centre is halfway', () => {
    const canvas = createCanvas(OVERVIEW)

    new ViewboxAnimation(canvas).to(GROUP, 600)
    runFrame(1000)
    runFrame(1300)

    // Width sqrt(1000 * 250) = 500, height sqrt(500 * 125) = 250; centre halfway between (500, 250) and (525, 262.5).
    expect(canvas.current.width).toBeCloseTo(500)
    expect(canvas.current.height).toBeCloseTo(250)
    expect(canvas.current.x + canvas.current.width / 2).toBeCloseTo(512.5)
    expect(canvas.current.y + canvas.current.height / 2).toBeCloseTo(256.25)
  })

  it('eases in and out: a tenth of the time covers less than a tenth of the way', () => {
    const canvas = createCanvas(OVERVIEW)

    new ViewboxAnimation(canvas).to(GROUP, 600)
    runFrame(1000)
    runFrame(1060)

    // A tenth of the zoom from 1000 to 250 would be 1000 * 0.25^0.1 ≈ 870.6.
    expect(canvas.current.width).toBeGreaterThan(871)
  })

  it('starts a new move from where the running one is', () => {
    const canvas = createCanvas(OVERVIEW)
    const animation = new ViewboxAnimation(canvas)
    animation.to(GROUP, 600)
    runFrame(1000)
    runFrame(1300)
    const halfway = canvas.current

    animation.to(OVERVIEW, 600)
    runFrame(2000)
    expect(canvas.current).toEqual(halfway)

    runFrame(2600)
    expect(canvas.current).toEqual(OVERVIEW)
  })

  it('stops on cancel', () => {
    const canvas = createCanvas(OVERVIEW)
    const animation = new ViewboxAnimation(canvas)
    animation.to(GROUP, 600)
    runFrame(1000)

    animation.cancel()

    expect(pendingFrames.size).toBe(0)
    expect(canvas.current).toEqual(OVERVIEW)
  })
})
