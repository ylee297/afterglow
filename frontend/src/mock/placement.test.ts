import { describe, expect, test } from 'vitest'
import { WORLD } from '../engine/tokens'
import { createRng } from './rng'
import { pickSpot } from './placement'

const inside = (p: { x: number; y: number }) =>
  p.x >= 150 && p.x <= WORLD.width - 150 && p.y >= 150 && p.y <= WORLD.height - 150

describe('pickSpot', () => {
  test('lands close to the hint when there is room', () => {
    const p = pickSpot({ x: 2000, y: 1200 }, [], createRng(1))
    expect(Math.hypot(p.x - 2000, p.y - 1200)).toBeLessThan(300)
    expect(inside(p)).toBe(true)
  })

  test('stays inside the lake even if the hint is far outside', () => {
    for (const hint of [{ x: -900, y: -900 }, { x: 9000, y: 9000 }, { x: 2000, y: -400 }]) {
      expect(inside(pickSpot(hint, [], createRng(2)))).toBe(true)
    }
  })

  test('keeps at least 40 units from every other candle in a crowded spot', () => {
    const others: { x: number; y: number }[] = []
    for (let gx = 0; gx < 12; gx++) for (let gy = 0; gy < 12; gy++) others.push({ x: 1800 + gx * 45, y: 1000 + gy * 45 })
    const p = pickSpot({ x: 2060, y: 1260 }, others, createRng(3))
    expect(inside(p)).toBe(true)
    for (const o of others) expect(Math.hypot(o.x - p.x, o.y - p.y)).toBeGreaterThanOrEqual(40)
  })

  test('is deterministic for a seed', () => {
    const a = pickSpot({ x: 1500, y: 900 }, [{ x: 1500, y: 900 }], createRng(7))
    const b = pickSpot({ x: 1500, y: 900 }, [{ x: 1500, y: 900 }], createRng(7))
    expect(a).toEqual(b)
  })

  test('still returns a point inside the lake when no spot is free', () => {
    const others: { x: number; y: number }[] = []
    for (let x = 150; x <= WORLD.width - 150; x += 30) for (let y = 150; y <= WORLD.height - 150; y += 30) others.push({ x, y })
    expect(inside(pickSpot({ x: 2000, y: 1200 }, others, createRng(4)))).toBe(true)
  })
})
