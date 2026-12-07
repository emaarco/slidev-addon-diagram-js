export type ZoomShortcut = 'zoom-in' | 'zoom-out' | 'zoom-to-100' | 'fit'

// The zoom keys of the workspace: ⌘ or Ctrl + `+` / `=`, `-` / `_` and `0`, also with ⇧ and on the numpad, and ⇧1 (the
// digit row's 1 in every layout) to fit. `0` goes by its key code first: ⇧0 types `=` on a German keyboard. No key
// counts with Alt or while an input method composes.
export function zoomShortcutOf(event: KeyboardEvent): ZoomShortcut | null {
  if (event.altKey || event.isComposing) return null
  if (!event.metaKey && !event.ctrlKey) return event.shiftKey && event.code === 'Digit1' ? 'fit' : null
  if (event.code === 'Digit0' || event.code === 'Numpad0' || event.key === '0') return 'zoom-to-100'
  if (event.key === '+' || event.key === '=' || event.code === 'NumpadAdd') return 'zoom-in'
  if (event.key === '-' || event.key === '_' || event.code === 'NumpadSubtract') return 'zoom-out'
  return null
}
