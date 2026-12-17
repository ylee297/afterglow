import { describe, expect, test } from 'vitest'
import { EffectBudget, RecentSet } from './effectBudget'

describe('EffectBudget', () => {
  test('allows up to the limit per second, then denies', () => {
    const b = new EffectBudget(3)
    expect([0, 100, 200, 300].map((t) => b.tryTake('ignite', t))).toEqual([true, true, true, false])
  })
  test('recovers once the window has passed', () => {
    const b = new EffectBudget(3)
    for (const t of [0, 10, 20]) b.tryTake('ignite', t)
    expect(b.tryTake('ignite', 500)).toBe(false)
    expect(b.tryTake('ignite', 1001)).toBe(true)
  })
  test('kinds do not share a budget', () => {
    const b = new EffectBudget(1)
    expect(b.tryTake('ignite', 0)).toBe(true)
    expect(b.tryTake('swell', 0)).toBe(true)
    expect(b.tryTake('ignite', 1)).toBe(false)
  })
  test('a burst of 200 in one frame plays only the budget', () => {
    const b = new EffectBudget(3)
    let played = 0
    for (let i = 0; i < 200; i++) if (b.tryTake('ignite', 5)) played++
    expect(played).toBe(3)
  })
})

describe('RecentSet', () => {
  test('reports a key seen within the window and records new ones', () => {
    const r = new RecentSet(1000)
    expect(r.hit('c1', 0)).toBe(false)
    expect(r.hit('c1', 500)).toBe(true)
    expect(r.hit('c2', 500)).toBe(false)
  })
  test('forgets a key after the window', () => {
    const r = new RecentSet(1000)
    r.hit('c1', 0)
    expect(r.hit('c1', 1500)).toBe(false)
  })
  test('ten supports on one candle within a second merge into one', () => {
    const r = new RecentSet(1000)
    let played = 0
    for (let i = 0; i < 10; i++) if (!r.hit('c1', i * 80)) played++
    expect(played).toBe(1)
  })
})
