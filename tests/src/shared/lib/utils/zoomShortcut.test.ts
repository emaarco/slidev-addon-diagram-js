import { describe, expect, it } from 'vitest'
import { zoomShortcutOf } from '../../../../../src/shared/lib/utils/zoomShortcut'

function key(init: KeyboardEventInit): KeyboardEvent {
  return new KeyboardEvent('keydown', init)
}

describe('zoomShortcutOf', () => {
  it.each([
    [{ key: '=', code: 'Equal', metaKey: true }, 'zoom-in'],
    [{ key: '+', code: 'Equal', metaKey: true, shiftKey: true }, 'zoom-in'],
    [{ key: '+', code: 'BracketRight', ctrlKey: true }, 'zoom-in'],
    [{ key: '+', code: 'NumpadAdd', ctrlKey: true }, 'zoom-in'],
    [{ key: '-', code: 'Minus', metaKey: true }, 'zoom-out'],
    [{ key: '_', code: 'Minus', metaKey: true, shiftKey: true }, 'zoom-out'],
    [{ key: '-', code: 'Slash', ctrlKey: true }, 'zoom-out'],
    [{ key: '-', code: 'NumpadSubtract', ctrlKey: true }, 'zoom-out'],
    [{ key: '0', code: 'Digit0', metaKey: true }, 'zoom-to-100'],
    [{ key: ')', code: 'Digit0', metaKey: true, shiftKey: true }, 'zoom-to-100'],
    [{ key: '=', code: 'Digit0', ctrlKey: true, shiftKey: true }, 'zoom-to-100'],
    [{ key: '0', code: 'Numpad0', ctrlKey: true }, 'zoom-to-100'],
    [{ key: '!', code: 'Digit1', shiftKey: true }, 'fit'],
  ])('reads %o as %s', (init, shortcut) => {
    expect(zoomShortcutOf(key(init))).toBe(shortcut)
  })

  it.each([
    [{ key: '+', code: 'Equal', shiftKey: true }],
    [{ key: '-', code: 'Minus' }],
    [{ key: '0', code: 'Digit0' }],
    [{ key: '1', code: 'Digit1' }],
    [{ key: '!', code: 'Digit1', shiftKey: true, metaKey: true }],
    [{ key: '!', code: 'Digit1', shiftKey: true, altKey: true }],
    [{ key: '=', code: 'Equal', metaKey: true, altKey: true }],
    [{ key: '=', code: 'Equal', metaKey: true, isComposing: true }],
    [{ key: 'k', code: 'KeyK', metaKey: true }],
  ])('ignores %o', (init) => {
    expect(zoomShortcutOf(key(init))).toBeNull()
  })
})
