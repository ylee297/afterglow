import { describe, expect, test } from 'vitest'
import { FrameStats } from './frameStats'

describe('FrameStats', () => {
  test('percentiles use nearest-rank', () => {
    const s = new FrameStats(200)
    for (let i = 1; i <= 100; i++) s.push(i)
    expect(s.p50()).toBe(50)
    expect(s.p95()).toBe(95)
  })

  test('keeps only the last `capacity` samples', () => {
    const s = new FrameStats(120)
    for (let i = 1; i <= 300; i++) s.push(i)
    expect(s.count).toBe(120)
    expect(s.p50()).toBe(240) // samples are 181..300
  })

  test('fps follows the average frame time', () => {
    const s = new FrameStats(60)
    for (let i = 0; i < 60; i++) s.push(1000 / 60)
    expect(s.fps()).toBeCloseTo(60, 5)
  })

  test('empty stats return zero without throwing', () => {
    const s = new FrameStats()
    expect(s.p50()).toBe(0)
    expect(s.p95()).toBe(0)
    expect(s.fps()).toBe(0)
  })

  test('reset clears the samples', () => {
    const s = new FrameStats(10)
    s.push(5)
    s.reset()
    expect(s.count).toBe(0)
    expect(s.fps()).toBe(0)
  })
})
