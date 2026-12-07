import { describe, expect, it } from 'vitest'

import { PillRoom } from '../../../../src/shared/lib/PillRoom'

// An island `top` px from the top of a tile `height` px high.
function anchorIn(height: number, top: number, tile = document.createElement('div')): HTMLElement {
  Object.defineProperty(tile, 'clientHeight', { get: () => height, configurable: true })
  const anchor = tile.appendChild(document.createElement('div'))
  Object.defineProperty(anchor, 'offsetTop', { get: () => top })
  return anchor
}

describe('PillRoom', () => {
  it('takes nothing until a pill measures itself', () => {
    expect(new PillRoom().height.value).toBe(0)
  })

  it('takes the tile from the top of the pill down, in whole px', () => {
    const room = new PillRoom()

    room.measure(anchorIn(300, 269.6))

    expect(room.height.value).toBe(30)
  })

  it('takes nothing for a pill outside a tile, and nothing once released', () => {
    const room = new PillRoom()
    room.measure(document.createElement('div'))
    expect(room.height.value).toBe(0)

    const anchor = anchorIn(300, 270)
    room.measure(anchor)
    room.release(anchor)
    expect(room.height.value).toBe(0)
  })

  it('takes the room of the tallest island in the row until it is released', () => {
    const room = new PillRoom()
    const tile = document.createElement('div')
    const button = anchorIn(300, 270, tile)
    const drawerHigh = anchorIn(300, 250, tile)

    room.measure(button)
    room.measure(drawerHigh)
    expect(room.height.value).toBe(50)

    room.release(drawerHigh)
    expect(room.height.value).toBe(30)
  })
})
