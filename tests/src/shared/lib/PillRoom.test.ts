import { describe, expect, it } from 'vitest'

import { PillRoom } from '../../../../src/shared/lib/PillRoom'

// A pill anchor `top` px from the top of a tile `height` px high.
function anchorIn(height: number, top: number): HTMLElement {
  const tile = document.createElement('div')
  Object.defineProperty(tile, 'clientHeight', { get: () => height })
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

    room.measure(anchorIn(300, 270))
    room.release()
    expect(room.height.value).toBe(0)
  })
})
