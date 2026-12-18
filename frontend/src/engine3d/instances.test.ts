import { describe, expect, test } from 'vitest'
import type { CandleSummary } from '../types/candle'
import { heightFraction } from '../engine/lifetime'
import { EMOTION_COLORS } from '../engine/tokens'
import { CandleInstances } from './instances'
import { SCALE } from './tokens3d'

const NOW = 1_000_000
const HOUR = 3_600_000
function candle(id: string, over: Partial<CandleSummary> = {}): CandleSummary {
  return { id, x: 100, y: 200, emotion: 'hope', createdAt: NOW, expiresAt: NOW + 24 * HOUR, supportCount: 0, ...over }
}

describe('CandleInstances', () => {
  test('add and remove keep the count right', () => {
    const inst = new CandleInstances(4)
    expect(inst.add(candle('a'), NOW)).toBe(true)
    expect(inst.add(candle('b'), NOW)).toBe(true)
    expect(inst.count).toBe(2)
    expect(inst.remove('a')).toBe(true)
    expect(inst.count).toBe(1)
    expect(inst.remove('a')).toBe(false)
    expect(inst.count).toBe(1)
  })

  test('removing a middle element moves the last into its slot and every id still maps to its own data', () => {
    const inst = new CandleInstances(8)
    for (const [i, id] of ['a', 'b', 'c', 'd'].entries()) inst.add(candle(id, { x: i * 10, y: i * 20 }), NOW)
    inst.remove('b')
    expect(inst.count).toBe(3)
    for (const [id, x, y] of [['a', 0, 0], ['c', 20, 40], ['d', 30, 60]] as const) {
      const i = inst.indexOf(id)
      expect(i).toBeGreaterThanOrEqual(0)
      expect(inst.position[i * 3]).toBeCloseTo(x * SCALE)
      expect(inst.position[i * 3 + 2]).toBeCloseTo(y * SCALE)
      expect(inst.get(id)?.id).toBe(id)
    }
    expect(inst.indexOf('b')).toBe(-1)
    expect(inst.get('b')).toBeNull()
  })

  test('removing the last element works', () => {
    const inst = new CandleInstances(4)
    inst.add(candle('a'), NOW)
    inst.add(candle('b'), NOW)
    expect(inst.remove('b')).toBe(true)
    expect(inst.count).toBe(1)
    expect(inst.indexOf('a')).toBe(0)
  })

  test('a duplicate id and an expired candle are refused', () => {
    const inst = new CandleInstances(4)
    expect(inst.add(candle('a'), NOW)).toBe(true)
    expect(inst.add(candle('a', { x: 5 }), NOW)).toBe(false)
    expect(inst.add(candle('e', { expiresAt: NOW }), NOW)).toBe(false)
    expect(inst.add(candle('f', { expiresAt: NaN }), NOW)).toBe(false)
    expect(inst.count).toBe(1)
  })

  test('growing from capacity 2 to 1000 keeps all data', () => {
    const inst = new CandleInstances(2)
    for (let i = 0; i < 1000; i++) inst.add(candle(`c${i}`, { x: i, y: i * 2 }), NOW)
    expect(inst.count).toBe(1000)
    expect(inst.capacity).toBeGreaterThanOrEqual(1000)
    for (const i of [0, 1, 2, 3, 499, 999]) {
      const k = inst.indexOf(`c${i}`)
      expect(inst.position[k * 3]).toBeCloseTo(i * SCALE)
      expect(inst.position[k * 3 + 2]).toBeCloseTo(i * 2 * SCALE)
    }
    expect(inst.dirty).toBe(true)
  })

  test('colour, phase and birth are packed', () => {
    const inst = new CandleInstances(4, NOW - 5000)
    inst.add(candle('a', { emotion: 'love' }), NOW)
    const rgb = EMOTION_COLORS.love
    expect(inst.colour[0]).toBeCloseTo(((rgb >> 16) & 255) / 255)
    expect(inst.colour[1]).toBeCloseTo(((rgb >> 8) & 255) / 255)
    expect(inst.colour[2]).toBeCloseTo((rgb & 255) / 255)
    expect(inst.birth[0]).toBeCloseTo(5)
    expect(inst.phase[0]).toBeGreaterThanOrEqual(0)
    expect(inst.phase[0]).toBeLessThan(Math.PI * 2)
  })

  test('phase differs between ids and is stable for the same id', () => {
    const a = new CandleInstances(4)
    const b = new CandleInstances(4)
    a.add(candle('x'), NOW)
    a.add(candle('y'), NOW)
    b.add(candle('x'), NOW)
    expect(a.phase[0]).toBe(b.phase[0])
    expect(a.phase[0]).not.toBe(a.phase[1])
  })

  test('update replaces the record and refreshHeights recomputes height from remaining life', () => {
    const inst = new CandleInstances(4)
    inst.add(candle('a'), NOW)
    inst.refreshHeights(NOW)
    expect(inst.heightFrac[0]).toBeCloseTo(heightFraction(24 * HOUR))
    inst.update(candle('a', { expiresAt: NOW + 48 * HOUR, supportCount: 24 }))
    inst.refreshHeights(NOW)
    expect(inst.get('a')?.supportCount).toBe(24)
    expect(inst.heightFrac[0]).toBeCloseTo(heightFraction(48 * HOUR))
    expect(() => inst.update(candle('missing'))).not.toThrow()
  })

  test('expiredIds lists exactly the candles with no time left', () => {
    const inst = new CandleInstances(4)
    inst.add(candle('a', { expiresAt: NOW + 1000 }), NOW)
    inst.add(candle('b', { expiresAt: NOW + 5000 }), NOW)
    expect(inst.expiredIds(NOW + 500)).toEqual([])
    expect(inst.expiredIds(NOW + 1000)).toEqual(['a'])
    expect(inst.expiredIds(NOW + 9000).sort()).toEqual(['a', 'b'])
    expect(new CandleInstances(2).expiredIds(NOW)).toEqual([])
  })

  test('zero candles is fine', () => {
    const inst = new CandleInstances(4)
    expect(inst.count).toBe(0)
    expect(inst.remove('x')).toBe(false)
    inst.refreshHeights(NOW)
  })
})
