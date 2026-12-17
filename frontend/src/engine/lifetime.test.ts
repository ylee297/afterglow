import { describe, expect, test } from 'vitest'
import { MAX_LIFE_MS } from './tokens'
import { dropExpired, heightFraction, remainingMs } from './lifetime'

const HOUR = 3_600_000

describe('heightFraction', () => {
  test('an out candle keeps the 12% stub', () => {
    expect(heightFraction(0)).toBe(0.12)
  })
  test('a 7 day candle is full height', () => {
    expect(heightFraction(MAX_LIFE_MS)).toBe(1)
  })
  test('a fresh 24h candle is about 45% tall', () => {
    expect(heightFraction(24 * HOUR)).toBeCloseTo(0.4527, 3)
  })
  test('a candle with 1h left is about 19% tall', () => {
    expect(heightFraction(1 * HOUR)).toBeCloseTo(0.1879, 3)
  })
  test('more than 7 days clamps to full height', () => {
    expect(heightFraction(30 * 24 * HOUR)).toBe(1)
  })
  test('negative and NaN fall back to the stub', () => {
    expect(heightFraction(-5)).toBe(0.12)
    expect(heightFraction(Number.NaN)).toBe(0.12)
  })
  test('is monotonic in remaining time', () => {
    let prev = -1
    for (let h = 0; h <= 168; h += 3) {
      const v = heightFraction(h * HOUR)
      expect(v).toBeGreaterThanOrEqual(prev)
      prev = v
    }
  })
})

describe('remainingMs', () => {
  test('never negative', () => {
    expect(remainingMs(1000, 1001)).toBe(0)
  })
  test('is the difference when in the future', () => {
    expect(remainingMs(1005, 1000)).toBe(5)
  })
  test('NaN expiry counts as out', () => {
    expect(remainingMs(Number.NaN, 1000)).toBe(0)
  })
})

describe('dropExpired', () => {
  const NOW = 1_000_000
  const c = (id: string, expiresAt: number) => ({ id, x: 0, y: 0, emotion: 'hope' as const, createdAt: 0, expiresAt, supportCount: 0 })
  test('keeps only candles with time left', () => {
    const list = [c('a', NOW + 1), c('b', NOW), c('c', NOW - 5), c('d', NOW + 9999)]
    expect(dropExpired(list, NOW).map((x) => x.id)).toEqual(['a', 'd'])
  })
  test('drops a candle with an invalid expiry', () => {
    expect(dropExpired([c('a', Number.NaN)], NOW)).toEqual([])
  })
  test('an empty list stays empty', () => {
    expect(dropExpired([], NOW)).toEqual([])
  })
})
