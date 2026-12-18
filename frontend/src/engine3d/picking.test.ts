import { describe, expect, test } from 'vitest'
import { createRng } from '../mock/rng'
import { CandleGrid, pickRadiusScene } from './picking'

function points(n: number, seed: number): { pos: Float32Array; xs: number[]; zs: number[] } {
  const r = createRng(seed)
  const pos = new Float32Array(n * 3)
  const xs: number[] = []
  const zs: number[] = []
  for (let i = 0; i < n; i++) {
    pos[i * 3] = Math.fround(r() * 400)
    pos[i * 3 + 2] = Math.fround(r() * 240)
    xs.push(pos[i * 3])
    zs.push(pos[i * 3 + 2])
  }
  return { pos, xs, zs }
}

describe('CandleGrid', () => {
  test('returns the closest of several candidates', () => {
    const pos = new Float32Array([10, 0, 10, 12, 0, 10, 20, 0, 20])
    const g = new CandleGrid()
    g.rebuild(pos, 3)
    expect(g.nearest(11.6, 10, 5)).toBe(1)
    expect(g.nearest(19, 19, 5)).toBe(2)
  })

  test('returns -1 beyond the maximum distance and with no candles', () => {
    const g = new CandleGrid()
    g.rebuild(new Float32Array(0), 0)
    expect(g.nearest(5, 5, 100)).toBe(-1)
    g.rebuild(new Float32Array([10, 0, 10]), 1)
    expect(g.nearest(20, 10, 5)).toBe(-1)
    expect(g.nearest(14.9, 10, 5)).toBe(0)
  })

  test('agrees with brute force on 1000 seeded points for 200 queries', () => {
    const { pos, xs, zs } = points(1000, 3)
    const g = new CandleGrid()
    g.rebuild(pos, 1000)
    const r = createRng(9)
    for (let q = 0; q < 200; q++) {
      const x = r() * 400
      const z = r() * 240
      const maxDist = 1 + r() * 8
      let best = -1
      let bd = maxDist * maxDist
      for (let i = 0; i < 1000; i++) {
        const d = (xs[i] - x) ** 2 + (zs[i] - z) ** 2
        if (d <= bd) {
          bd = d
          best = i
        }
      }
      expect(g.nearest(x, z, maxDist)).toBe(best)
    }
  })

  test('a very large search radius still works (falls back to a full scan)', () => {
    const pos = new Float32Array([1, 0, 1, 300, 0, 200])
    const g = new CandleGrid()
    g.rebuild(pos, 2)
    expect(g.nearest(290, 190, 1e9)).toBe(1)
  })

  test('only the first `count` points are used after a rebuild', () => {
    const g = new CandleGrid()
    g.rebuild(new Float32Array([10, 0, 10, 11, 0, 10]), 1)
    expect(g.nearest(11, 10, 5)).toBe(0)
  })
})

describe('pickRadiusScene', () => {
  test('equals 22 px of screen at a hand-computed case', () => {
    // fov 90deg, viewport 1000 px, distance 10: one pixel is 2*10*tan(45deg)/1000 = 0.02 units.
    expect(pickRadiusScene(10, 1000, 90)).toBeCloseTo(0.44, 9)
  })
  test('grows linearly with distance and shrinks with a taller viewport', () => {
    expect(pickRadiusScene(20, 1000, 90)).toBeCloseTo(2 * pickRadiusScene(10, 1000, 90), 9)
    expect(pickRadiusScene(10, 2000, 90)).toBeCloseTo(pickRadiusScene(10, 1000, 90) / 2, 9)
  })
  test('respects a custom minimum in pixels', () => {
    expect(pickRadiusScene(10, 1000, 90, 44)).toBeCloseTo(0.88, 9)
  })
})
