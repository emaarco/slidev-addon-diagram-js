import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastStack } from '../../../../src/shared/lib/ToastStack'

describe('ToastStack', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  function texts(stack: ToastStack): string[] {
    return stack.toasts.value.map(toast => toast.text)
  }

  it('keeps the three newest toasts', () => {
    const stack = new ToastStack()

    ;['one', 'two', 'three', 'four'].forEach(text => stack.show('info', text))

    expect(texts(stack)).toEqual(['two', 'three', 'four'])
  })

  it('lets a toast fade, a danger toast later, and keeps one with an action', () => {
    const stack = new ToastStack()
    stack.show('success', 'Saved')
    stack.show('danger', 'Failed')
    stack.show('danger', 'Failed with an action', { action: { label: 'Save as…', run: vi.fn() } })

    vi.advanceTimersByTime(3000)
    expect(texts(stack)).toEqual(['Failed', 'Failed with an action'])
    vi.advanceTimersByTime(2500)
    expect(texts(stack)).toEqual(['Failed with an action'])
  })

  it('runs an action and closes its toast', () => {
    const stack = new ToastStack()
    const run = vi.fn()
    stack.show('danger', 'Failed', { action: { label: 'Save as…', run } })

    stack.act(stack.toasts.value[0])

    expect(run).toHaveBeenCalledOnce()
    expect(texts(stack)).toEqual([])
  })

  it('clears every toast and its timer', () => {
    const stack = new ToastStack()
    stack.show('success', 'Saved')

    stack.clear()
    stack.show('info', 'Next')
    vi.advanceTimersByTime(1000)

    expect(texts(stack)).toEqual(['Next'])
  })
})
