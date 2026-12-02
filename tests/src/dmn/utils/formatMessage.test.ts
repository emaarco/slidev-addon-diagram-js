import { describe, it, expect } from 'vitest'
import { formatMessage } from '../../../../src/dmn/utils/formatMessage'

describe('formatMessage', () => {
  it('fills the placeholders from the replacements', () => {
    expect(formatMessage({
      template: 'UNIQUE hit policy violated: {count} rules matched (expected at most one)',
      replacements: { count: '2' },
    })).toBe('UNIQUE hit policy violated: 2 rules matched (expected at most one)')
  })

  it('returns a template without placeholders unchanged', () => {
    expect(formatMessage({ template: 'ANY hit policy violated: matching rules produced different outputs' }))
      .toBe('ANY hit policy violated: matching rules produced different outputs')
  })

  it('keeps a placeholder that has no replacement', () => {
    expect(formatMessage({ template: '{policy} hit policy', replacements: {} })).toBe('{policy} hit policy')
  })

  it('leaves unclosed braces as they are, in linear time', () => {
    const unclosed = '{'.repeat(100_000)
    expect(formatMessage({ template: unclosed })).toBe(unclosed)
  }, 1000)
})
