import { describe, expect, test } from 'vitest'
import { pickOnScreen } from './picking'

// A flat test projection: screen x = 10 * x, screen y = 600 - 10 * y (height goes up the screen); z is ignored.
const project = (x: number, y: number, _z: number, out: { x: number; y: number }): boolean => {
  out.x = x * 10
  out.y = 600 - y * 10
  return true
}
const flameTop = (h: number) => 2.2 * h + 1.2

/** Candles at (x, 0, z) with the given height fractions. */
function scene(xs: number[], hs: number[]) {
  const pos = new Float32Array(xs.length * 3)
  xs.forEach((x, i) => (pos[i * 3] = x))
  return { pos, h: Float32Array.from(hs), count: xs.length }
}

describe('pickOnScreen', () => {
  test('clicking the flame tip of a tall candle picks it', () => {
    const s = scene([50], [1])
    const tipY = 600 - flameTop(1) * 10
    expect(pickOnScreen(s.pos, s.h, s.count, project, 500, tipY, 22)).toBe(0)
  })
  test('clicking the base of a stub candle picks it', () => {
    const s = scene([50], [0.12])
    expect(pickOnScreen(s.pos, s.h, s.count, project, 500, 600, 22)).toBe(0)
  })
  test('clicking the middle of a tall body picks it (the whole candle is the target, not one point)', () => {
    const s = scene([50], [1])
    const midY = 600 - (flameTop(1) / 2) * 10
    expect(pickOnScreen(s.pos, s.h, s.count, project, 500, midY, 5)).toBe(0)
  })
  test('a click farther than the radius from the whole candle picks nothing', () => {
    const s = scene([50], [1])
    expect(pickOnScreen(s.pos, s.h, s.count, project, 500 + 30, 600, 22)).toBe(-1)
  })
  test('the closer of two candles wins', () => {
    const s = scene([50, 56], [0.5, 0.5])
    expect(pickOnScreen(s.pos, s.h, s.count, project, 563, 590, 22)).toBe(1)
    expect(pickOnScreen(s.pos, s.h, s.count, project, 497, 590, 22)).toBe(0)
  })
  test('candles the projection rejects (behind the camera) are ignored', () => {
    const s = scene([50, 52], [0.5, 0.5])
    const reject = (x: number, y: number, z: number, out: { x: number; y: number }) =>
      x === 50 ? false : project(x, y, z, out)
    expect(pickOnScreen(s.pos, s.h, s.count, project, 500, 590, 22)).toBe(0)
    expect(pickOnScreen(s.pos, s.h, s.count, reject, 500, 590, 22)).toBe(1)
  })
  test('no candles picks nothing', () => {
    const s = scene([], [])
    expect(pickOnScreen(s.pos, s.h, s.count, project, 0, 0, 22)).toBe(-1)
  })
  test('only the first `count` entries are considered', () => {
    const s = scene([50, 52], [0.5, 0.5])
    expect(pickOnScreen(s.pos, s.h, s.count, project, 521, 590, 22)).toBe(1)
    expect(pickOnScreen(s.pos, s.h, 1, project, 521, 590, 22)).toBe(0)
  })
})
