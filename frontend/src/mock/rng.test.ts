import { describe, expect, test } from 'vitest'
import { createRng } from './rng'

describe('createRng', () => {
  test('same seed gives the same sequence', () => {
    const a = createRng(42)
    const b = createRng(42)
    for (let i = 0; i < 50; i++) expect(a()).toBe(b())
  })
  test('different seeds give different sequences', () => {
    expect(createRng(1)()).not.toBe(createRng(2)())
  })
  test('values stay in [0, 1)', () => {
    const r = createRng(7)
    for (let i = 0; i < 10_000; i++) {
      const v = r()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })
})
