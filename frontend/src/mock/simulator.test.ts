import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { ServerClock } from '../engine/clock'
import { MAX_LIFE_MS, WORLD } from '../engine/tokens'
import type { CandleSummary } from '../types/candle'
import { generateCandles } from './candles'
import { startSimulator, type SimulatorTarget } from './simulator'

const NOW = 1_800_000_000_000
const MIN = 60_000

function recorder() {
  const calls = { add: [] as CandleSummary[], update: [] as { id: string; expiresAt?: number; cause: string }[], remove: [] as { id: string; reason: string }[] }
  const target: SimulatorTarget = {
    addCandle: (c) => void calls.add.push(c),
    updateCandle: (id, patch, cause) => void calls.update.push({ id, expiresAt: patch.expiresAt, cause }),
    removeCandle: (id, reason) => void calls.remove.push({ id, reason }),
  }
  return { calls, target }
}

function start(opts: { protectedIds?: string[]; seed?: number } = {}) {
  const clock = new ServerClock(0, () => Date.now())
  const initial = generateCandles(60, 1, NOW)
  const { calls, target } = recorder()
  const stop = startSimulator(target, {
    clock,
    seed: opts.seed ?? 1,
    ratePerMin: 12,
    initial,
    isProtected: (id) => (opts.protectedIds ?? []).includes(id),
  })
  return { calls, stop, initial }
}

describe('startSimulator', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })
  afterEach(() => vi.useRealTimers())

  test('produces new candles, supports and deletions over time', () => {
    const { calls, stop } = start()
    vi.advanceTimersByTime(30 * MIN)
    stop()
    expect(calls.add.length).toBeGreaterThan(0)
    expect(calls.update.length).toBeGreaterThan(0)
    expect(calls.remove.length).toBeGreaterThan(0)
    expect(calls.update.every((u) => u.cause === 'other')).toBe(true)
    expect(calls.remove.every((r) => r.reason === 'deleted')).toBe(true)
  })

  test('stop() halts everything', () => {
    const { calls, stop } = start()
    vi.advanceTimersByTime(5 * MIN)
    stop()
    const n = calls.add.length + calls.update.length + calls.remove.length
    vi.advanceTimersByTime(60 * MIN)
    expect(calls.add.length + calls.update.length + calls.remove.length).toBe(n)
  })

  test('never touches a protected (selected) candle', () => {
    const { initial, calls, stop } = start({ protectedIds: ['c1-0', 'c1-1', 'c1-2', 'c1-3', 'c1-4', 'c1-5'] })
    vi.advanceTimersByTime(60 * MIN)
    stop()
    const touched = new Set([...calls.update.map((u) => u.id), ...calls.remove.map((r) => r.id)])
    for (const id of ['c1-0', 'c1-1', 'c1-2', 'c1-3', 'c1-4', 'c1-5']) expect(touched.has(id)).toBe(false)
    expect(initial.length).toBe(60)
  })

  test('new candles are valid: unique ids, inside the lake, fresh lifetime', () => {
    const { calls, stop } = start()
    vi.advanceTimersByTime(60 * MIN)
    stop()
    const ids = calls.add.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const c of calls.add) {
      expect(c.x).toBeGreaterThanOrEqual(150)
      expect(c.x).toBeLessThanOrEqual(WORLD.width - 150)
      expect(c.y).toBeGreaterThanOrEqual(150)
      expect(c.y).toBeLessThanOrEqual(WORLD.height - 150)
      expect(c.expiresAt).toBeGreaterThan(c.createdAt)
    }
  })

  test('supports never push a candle past 7 days from creation or revive an expired one', () => {
    const { calls, stop, initial } = start()
    vi.advanceTimersByTime(120 * MIN)
    stop()
    const byId = new Map([...initial, ...calls.add].map((c) => [c.id, c]))
    for (const u of calls.update) {
      const c = byId.get(u.id)!
      expect(u.expiresAt!).toBeLessThanOrEqual(c.createdAt + MAX_LIFE_MS)
      expect(u.expiresAt!).toBeGreaterThan(c.createdAt)
    }
  })

  test('builds on the live candle state when asked, so it never overwrites a newer lifetime', () => {
    const clock = new ServerClock(0, () => Date.now())
    const initial = generateCandles(60, 1, NOW)
    const byId = new Map(initial.map((c) => [c.id, c]))
    const { calls, target } = recorder()
    const stop = startSimulator(target, {
      clock,
      seed: 1,
      ratePerMin: 12,
      initial,
      // Someone else already pushed every candle to 10 minutes short of the 7 day cap.
      current: (id) => {
        const c = byId.get(id)
        return c ? { ...c, expiresAt: c.createdAt + MAX_LIFE_MS - 10 * MIN } : null
      },
    })
    vi.advanceTimersByTime(60 * MIN)
    stop()
    const forInitial = calls.update.filter((u) => byId.has(u.id))
    expect(forInitial.length).toBeGreaterThan(0)
    for (const u of forInitial) expect(u.expiresAt).toBe(byId.get(u.id)!.createdAt + MAX_LIFE_MS)
  })

  test('skips a candle that is already gone', () => {
    const clock = new ServerClock(0, () => Date.now())
    const initial = generateCandles(10, 1, NOW)
    const { calls, target } = recorder()
    const stop = startSimulator(target, { clock, seed: 1, ratePerMin: 12, initial, current: () => null })
    vi.advanceTimersByTime(60 * MIN)
    stop()
    expect(calls.update.filter((u) => u.id.startsWith('c1-'))).toEqual([])
    expect(calls.remove.filter((r) => r.id.startsWith('c1-'))).toEqual([])
  })

  test('is deterministic for a seed', () => {
    const a = start({ seed: 9 })
    vi.advanceTimersByTime(20 * MIN)
    a.stop()
    vi.setSystemTime(NOW)
    const b = start({ seed: 9 })
    vi.advanceTimersByTime(20 * MIN)
    b.stop()
    expect(a.calls.add.map((c) => [c.x, c.y])).toEqual(b.calls.add.map((c) => [c.x, c.y]))
  })
})
