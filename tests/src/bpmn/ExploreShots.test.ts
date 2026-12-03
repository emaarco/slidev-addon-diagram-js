import { describe, expect, it } from 'vitest'

import { ExploreShots } from '../../../src/bpmn/ExploreShots'

describe('ExploreShots', () => {
  const shots = new ExploreShots(['Order', 'Payment'])

  it('takes one slide click per step', () => {
    expect(shots.clicks).toBe(2)
  })

  it('shows the whole process before the first click and one step per click after it', () => {
    expect(shots.at(0)).toBe('all')
    expect(shots.at(1)).toBe('Order')
    expect(shots.at(2)).toBe('Payment')
  })

  it('keeps the last step when the slide has more clicks than steps', () => {
    expect(shots.at(5)).toBe('Payment')
  })

  it('shows the whole process on every click without steps', () => {
    expect(new ExploreShots([]).at(3)).toBe('all')
  })
})
