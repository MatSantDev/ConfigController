import { describe, expect, it } from 'vitest'
import { isTurbo, pressesIn } from './turbo'

describe('turbo', () => {
  it('muitos apertos em 1 segundo é turbo', () => {
    const times = Array.from({ length: 10 }, (_, i) => 1000 + i * 80)
    expect(isTurbo(pressesIn(times, 1800))).toBe(true)
  })

  it('apertos de dedo não são turbo', () => {
    expect(isTurbo(pressesIn([1000, 1250, 1500, 1750], 1800))).toBe(false)
  })

  it('apertos velhos saem da conta', () => {
    const times = Array.from({ length: 10 }, (_, i) => 1000 + i * 80)
    expect(pressesIn(times, 5000)).toEqual([])
  })
})
