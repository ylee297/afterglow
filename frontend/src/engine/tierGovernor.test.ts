import { describe, expect, test } from 'vitest'
import { TierGovernor, pickInitialTier } from './tierGovernor'
import type { Tier } from './tokens'

/** Feed constant-length frames for `durationMs`; returns [timeMs, newTier] for each change. */
function run(g: TierGovernor, frameMs: number, durationMs: number, startMs = 0): [number, Tier][] {
  const changes: [number, Tier][] = []
  for (let t = startMs; t < startMs + durationMs; t += frameMs) {
    const next = g.observe(frameMs, t + frameMs)
    if (next) changes.push([t + frameMs - startMs, next])
  }
  return changes
}

describe('TierGovernor', () => {
  test('smooth 16 ms frames never change the tier', () => {
    const g = new TierGovernor('high')
    expect(run(g, 16, 10_000)).toEqual([])
    expect(g.tier).toBe('high')
  })

  test('sustained slow frames drop high to medium exactly once, within about 3.5 s', () => {
    const g = new TierGovernor('high')
    const changes = run(g, 40, 3_500)
    expect(changes).toHaveLength(1)
    expect(changes[0][1]).toBe('medium')
    expect(g.tier).toBe('medium')
  })

  test('there is a cooldown, then a further drop to low', () => {
    const g = new TierGovernor('high')
    const first = run(g, 40, 3_500)
    expect(first).toHaveLength(1)
    // 4 more seconds of slow frames: still inside the 5 s cooldown, so nothing changes.
    expect(run(g, 40, 4_000, 3_500)).toEqual([])
    // Then enough slow frames after the cooldown for one more drop.
    const later = run(g, 40, 6_000, 7_500)
    expect(later).toHaveLength(1)
    expect(later[0][1]).toBe('low')
  })

  test('low is the floor', () => {
    const g = new TierGovernor('low')
    expect(run(g, 80, 20_000)).toEqual([])
    expect(g.tier).toBe('low')
  })

  test('a single long frame among smooth ones does not trigger a drop', () => {
    const g = new TierGovernor('high')
    let t = 0
    const changes: Tier[] = []
    for (let i = 0; i < 400; i++) {
      const ms = i === 200 ? 200 : 16
      t += ms
      const n = g.observe(ms, t)
      if (n) changes.push(n)
    }
    expect(changes).toEqual([])
  })

  test('recovering to smooth frames never moves the tier back up', () => {
    const g = new TierGovernor('high')
    run(g, 40, 3_500)
    expect(g.tier).toBe('medium')
    run(g, 16, 20_000, 3_500)
    expect(g.tier).toBe('medium')
  })

  test('limits are configurable', () => {
    const g = new TierGovernor('high', { p95LimitMs: 10, windowMs: 1000, minSamples: 20, cooldownMs: 100 })
    expect(run(g, 16, 1_500).map((c) => c[1])).toContain('medium')
  })
})

describe('pickInitialTier', () => {
  test('capable hardware (or unknown hints) starts high', () => {
    expect(pickInitialTier({ cores: 8, memoryGB: 8 })).toBe('high')
    expect(pickInitialTier({})).toBe('high')
    expect(pickInitialTier({ cores: 12 })).toBe('high')
  })
  test('modest hardware starts medium', () => {
    expect(pickInitialTier({ cores: 4, memoryGB: 8 })).toBe('medium')
    expect(pickInitialTier({ cores: 8, memoryGB: 4 })).toBe('medium')
  })
  test('weak hardware starts low', () => {
    expect(pickInitialTier({ cores: 2, memoryGB: 4 })).toBe('low')
    expect(pickInitialTier({ cores: 8, memoryGB: 1 })).toBe('low')
  })
})
