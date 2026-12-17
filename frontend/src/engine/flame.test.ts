import { describe, expect, test } from 'vitest'
import { flicker, windAt } from './flame'

describe('flicker', () => {
  test('stays within bounds for any phase and wind', () => {
    for (const phase of [0, 1.3, 2.9, 5.5]) {
      for (const wind of [-1, -0.4, 0, 0.7, 1]) {
        for (let t = 0; t <= 120; t += 1 / 60) {
          const f = flicker(t, phase, wind)
          expect(f.scaleY).toBeGreaterThanOrEqual(0.88)
          expect(f.scaleY).toBeLessThanOrEqual(1.12)
          expect(f.alpha).toBeGreaterThanOrEqual(0.85)
          expect(f.alpha).toBeLessThanOrEqual(1)
          expect(Math.abs(f.skewX)).toBeLessThanOrEqual(0.12 + 0.15 * Math.abs(wind) + 1e-12)
        }
      }
    }
  })

  test('different phases differ at the same time', () => {
    expect(flicker(3.2, 0.4, 0)).not.toEqual(flicker(3.2, 2.4, 0))
  })

  test('is deterministic', () => {
    expect(flicker(7.5, 1.1, 0.3)).toEqual(flicker(7.5, 1.1, 0.3))
  })

  test('amplitude 0 is exactly neutral', () => {
    expect(flicker(12.3, 2, 0.8, 0)).toEqual({ scaleY: 1, skewX: 0, alpha: 1 })
  })

  test('a smaller amplitude moves less than a larger one', () => {
    const a = flicker(4.4, 1, 0.5, 0.2)
    const b = flicker(4.4, 1, 0.5, 1)
    expect(Math.abs(a.scaleY - 1)).toBeLessThan(Math.abs(b.scaleY - 1))
  })
})

describe('windAt', () => {
  test('stays in [-1, 1] and changes slowly', () => {
    let prev = windAt(0)
    for (let t = 0; t < 600; t += 0.5) {
      const w = windAt(t)
      expect(Math.abs(w)).toBeLessThanOrEqual(1)
      expect(Math.abs(w - prev)).toBeLessThan(0.1)
      prev = w
    }
  })
})
