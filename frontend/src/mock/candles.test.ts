import { describe, expect, test } from 'vitest'
import { EMOTIONS } from '../types/candle'
import { MAX_LIFE_MS, WORLD } from '../engine/tokens'
import { generateCandles } from './candles'

const NOW = 1_800_000_000_000
const MIN = 60_000

describe('generateCandles', () => {
  test('returns exactly the requested count, and nothing for zero', () => {
    expect(generateCandles(0, 1, NOW)).toEqual([])
    expect(generateCandles(50, 1, NOW)).toHaveLength(50)
    expect(generateCandles(1000, 42, NOW)).toHaveLength(1000)
  })

  test('keeps every candle inside the lake with a 150 unit margin', () => {
    for (const c of generateCandles(1000, 42, NOW)) {
      expect(c.x).toBeGreaterThanOrEqual(150)
      expect(c.x).toBeLessThanOrEqual(WORLD.width - 150)
      expect(c.y).toBeGreaterThanOrEqual(150)
      expect(c.y).toBeLessThanOrEqual(WORLD.height - 150)
    }
  })

  test('keeps at least 40 units between any two candles at 1000', () => {
    const list = generateCandles(1000, 42, NOW)
    let min = Infinity
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        min = Math.min(min, Math.hypot(list[i].x - list[j].x, list[i].y - list[j].y))
      }
    }
    expect(min).toBeGreaterThanOrEqual(40)
  })

  test('is deterministic per seed and differs between seeds', () => {
    expect(generateCandles(100, 7, NOW)).toEqual(generateCandles(100, 7, NOW))
    expect(generateCandles(100, 7, NOW)).not.toEqual(generateCandles(100, 8, NOW))
  })

  test('lifetimes respect the product rules', () => {
    for (const c of generateCandles(500, 3, NOW)) {
      expect(c.createdAt).toBeLessThan(NOW)
      expect(c.expiresAt - NOW).toBeGreaterThanOrEqual(20 * MIN)
      expect(c.expiresAt - NOW).toBeLessThanOrEqual(MAX_LIFE_MS)
      expect(c.expiresAt).toBeLessThanOrEqual(c.createdAt + MAX_LIFE_MS)
    }
  })

  test('ids are unique and every emotion appears', () => {
    const list = generateCandles(1000, 5, NOW)
    expect(new Set(list.map((c) => c.id)).size).toBe(1000)
    expect(new Set(list.map((c) => c.emotion))).toEqual(new Set(EMOTIONS))
  })
})
