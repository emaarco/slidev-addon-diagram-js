import { describe, expect, it } from 'vitest'
import { isTyping } from '../../../../../src/shared/lib/utils/isTyping'

// Asked while the key is dispatched, at document like the workspace's listeners: only then has it a composed path.
function typingOn(target: Element): boolean {
  let typing: boolean | null = null
  document.addEventListener('keydown', (event) => { typing = isTyping(event) }, { once: true })
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true, composed: true }))
  return typing!
}

describe('isTyping', () => {
  it('sees text fields, also inside a shadow root, and nothing else', () => {
    const host = document.createElement('div')
    document.body.append(host)
    const root = host.attachShadow({ mode: 'open' })

    expect(typingOn(root.appendChild(document.createElement('textarea')))).toBe(true)
    expect(typingOn(document.body.appendChild(document.createElement('input')))).toBe(true)
    expect(typingOn(root.appendChild(document.createElement('select')))).toBe(true)
    expect(typingOn(root.appendChild(document.createElement('button')))).toBe(false)
    expect(typingOn(host)).toBe(false)
    document.body.replaceChildren()
  })
})
