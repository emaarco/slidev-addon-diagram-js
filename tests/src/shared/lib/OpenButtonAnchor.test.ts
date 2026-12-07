import { describe, expect, it, vi } from 'vitest'
import { OpenButtonAnchor } from '../../../../src/shared/lib/OpenButtonAnchor'

describe('OpenButtonAnchor', () => {
  it('announces a head row from deep inside the preview to the preview', () => {
    const preview = document.createElement('div')
    const viewerContainer = preview.appendChild(document.createElement('div'))
    const heard = vi.fn()
    preview.addEventListener(OpenButtonAnchor.event, event => heard(OpenButtonAnchor.rowOf(event)))
    const row = new DOMRect(10, 20, 300, 40)

    OpenButtonAnchor.announce(viewerContainer, row)
    OpenButtonAnchor.announce(viewerContainer, null)

    expect(heard.mock.calls).toEqual([[row], [null]])
  })

  it('centres Open on the row, 6px from its right end, in layout px of a scaled slide', () => {
    const preview = document.createElement('div')
    Object.defineProperty(preview, 'offsetWidth', { value: 400 })
    // The slide is drawn at twice its layout size.
    preview.getBoundingClientRect = () => new DOMRect(100, 50, 800, 600)

    const place = OpenButtonAnchor.placeIn(preview, new DOMRect(116, 66, 700, 80))

    // Row top 8px and 40px high: Open (22px) at 8 + 9. The row ends 84 screen px (42px) left of the preview's right.
    expect(place).toEqual({ top: '17px', right: '48px' })
  })

  it('keeps Open inside the preview when the row reaches past it', () => {
    const preview = document.createElement('div')
    Object.defineProperty(preview, 'offsetWidth', { value: 400 })
    preview.getBoundingClientRect = () => new DOMRect(0, 0, 400, 300)

    expect(OpenButtonAnchor.placeIn(preview, new DOMRect(8, 8, 900, 40))?.right).toBe('6px')
  })

  it('places nothing in a preview without a size, or for a row without height', () => {
    const preview = document.createElement('div')
    preview.getBoundingClientRect = () => new DOMRect(0, 0, 0, 0)

    expect(OpenButtonAnchor.placeIn(preview, new DOMRect(0, 0, 10, 10))).toBeNull()
  })
})
