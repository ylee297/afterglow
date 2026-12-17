import { describe, expect, test } from 'vitest'
import { hitRadiusWorld, nearestCandle, resolveSelection } from './hit'

const pts = [
  { id: 'a', x: 100, y: 100 },
  { id: 'b', x: 130, y: 100 },
  { id: 'c', x: 500, y: 500 },
]

describe('nearestCandle', () => {
  test('returns the nearest candle inside the radius', () => {
    expect(nearestCandle(pts, 118, 100, 40)).toBe('b')
    expect(nearestCandle(pts, 105, 100, 40)).toBe('a')
  })
  test('returns null when nothing is within the radius', () => {
    expect(nearestCandle(pts, 300, 300, 40)).toBeNull()
  })
  test('returns null for an empty lake', () => {
    expect(nearestCandle([], 0, 0, 100)).toBeNull()
  })
  test('on an exact tie the first candle wins', () => {
    expect(nearestCandle(pts, 115, 100, 40)).toBe('a')
  })
})

describe('hitRadiusWorld', () => {
  test('is at least 22 screen pixels at every zoom', () => {
    for (const zoom of [0.5, 1, 2, 3]) {
      expect(hitRadiusWorld(zoom) * zoom).toBeGreaterThanOrEqual(22 - 1e-9)
    }
  })
  test('grows in world units as the view zooms out', () => {
    expect(hitRadiusWorld(0.5)).toBeGreaterThan(hitRadiusWorld(2))
  })
})

describe('resolveSelection', () => {
  const exists = (id: string) => id === 'real'
  test('keeps an existing candle', () => {
    expect(resolveSelection('real', exists)).toBe('real')
  })
  test('a candle that is gone (stale list row) resolves to no selection', () => {
    expect(resolveSelection('ghost', exists)).toBeNull()
  })
  test('null stays null', () => {
    expect(resolveSelection(null, exists)).toBeNull()
  })
})
