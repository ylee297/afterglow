import { describe, expect, test } from 'vitest'
import { VelocityTracker, isTap } from './gestures'

describe('isTap', () => {
  test('small movement is a tap, large movement is a drag', () => {
    expect(isTap(100, 100, 103, 104)).toBe(true)
    expect(isTap(100, 100, 100, 107)).toBe(false)
  })
  test('the threshold is configurable', () => {
    expect(isTap(0, 0, 8, 0, 10)).toBe(true)
  })
})

describe('VelocityTracker', () => {
  test('constant motion gives that velocity', () => {
    const v = new VelocityTracker()
    for (let t = 0; t <= 80; t += 16) v.add(t * 2, t * -1, t)
    const { vx, vy } = v.velocity()
    expect(vx).toBeCloseTo(2, 5)
    expect(vy).toBeCloseTo(-1, 5)
  })
  test('samples older than 100 ms before the last one are ignored', () => {
    const v = new VelocityTracker()
    v.add(0, 0, 0)
    v.add(1000, 0, 50) // old fast movement
    v.add(1000, 0, 400)
    v.add(1000, 0, 450) // now stationary
    expect(v.velocity().vx).toBe(0)
  })
  test('a finger that rested before release gives no fling', () => {
    const v = new VelocityTracker()
    for (let t = 0; t <= 80; t += 16) v.add(t * 2, 0, t)
    expect(v.velocity(100).vx).toBeCloseTo(2, 5) // released right away
    expect(v.velocity(400)).toEqual({ vx: 0, vy: 0 }) // paused 320 ms before releasing
  })
  test('fewer than two samples give zero', () => {
    const v = new VelocityTracker()
    expect(v.velocity()).toEqual({ vx: 0, vy: 0 })
    v.add(5, 5, 10)
    expect(v.velocity()).toEqual({ vx: 0, vy: 0 })
  })
  test('reset forgets everything', () => {
    const v = new VelocityTracker()
    v.add(0, 0, 0)
    v.add(10, 0, 10)
    v.reset()
    expect(v.velocity()).toEqual({ vx: 0, vy: 0 })
  })
})
