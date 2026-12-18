import { describe, expect, test } from 'vitest'
import { WORLD } from '../engine/tokens'
import { buildShoreMask, distanceToPolygon, makeShoreline, pointInPolygon } from './shoreline'

const SQUARE = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 10 },
  { x: 0, y: 10 },
]

describe('polygon helpers', () => {
  test('pointInPolygon', () => {
    expect(pointInPolygon(5, 5, SQUARE)).toBe(true)
    expect(pointInPolygon(11, 5, SQUARE)).toBe(false)
    expect(pointInPolygon(-1, -1, SQUARE)).toBe(false)
  })
  test('distanceToPolygon is the distance to the nearest edge', () => {
    expect(distanceToPolygon(5, 5, SQUARE)).toBeCloseTo(5)
    expect(distanceToPolygon(2, 5, SQUARE)).toBeCloseTo(2)
    expect(distanceToPolygon(13, 14, SQUARE)).toBeCloseTo(5) // to the corner (10,10)
  })
})

describe('makeShoreline', () => {
  const shore = makeShoreline()
  test('is a closed ring of 160 points inside the world, inset at least 70 units', () => {
    expect(shore).toHaveLength(160)
    for (const p of shore) {
      expect(p.x).toBeGreaterThanOrEqual(70 - 1e-6)
      expect(p.x).toBeLessThanOrEqual(WORLD.width - 70 + 1e-6)
      expect(p.y).toBeGreaterThanOrEqual(70 - 1e-6)
      expect(p.y).toBeLessThanOrEqual(WORLD.height - 70 + 1e-6)
    }
  })
  test('is deterministic and contains the centre of the lake', () => {
    expect(makeShoreline()).toEqual(shore)
    expect(pointInPolygon(WORLD.width / 2, WORLD.height / 2, shore)).toBe(true)
  })
})

describe('buildShoreMask', () => {
  const size = 64
  const shore = makeShoreline()
  const mask = buildShoreMask(size, shore)
  const at = (i: number, j: number) => mask[j * size + i]
  test('has one byte per texel', () => {
    expect(mask).toHaveLength(size * size)
  })
  test('is zero outside the lake and full in the deep middle', () => {
    expect(at(0, 0)).toBe(0)
    expect(at(size - 1, size - 1)).toBe(0)
    expect(at(size / 2, size / 2)).toBe(255)
  })
  test('is shallower near the shore than in the middle, and never outside 0..255', () => {
    // Walk left from the centre along the middle row until the first zero texel: the last inside texel is shallow.
    const row = size / 2
    let i = size / 2
    while (i > 0 && at(i - 1, row) > 0) i--
    expect(at(i, row)).toBeLessThan(at(size / 2, row))
    for (const v of mask) {
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(255)
    }
  })
})
