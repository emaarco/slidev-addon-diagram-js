// The key goes to a text field: its first target in the composed path, so a field inside a shadow root (the data
// simulation's Variables panel) counts too, where the event's target is the shadow host.
export function isTyping(event: Event): boolean {
  const element = (event.composedPath()[0] ?? event.target) as HTMLElement | null
  return !!element && (element.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName))
}
