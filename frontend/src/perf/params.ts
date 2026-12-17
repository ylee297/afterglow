import type { Tier } from '../engine/tokens'

export interface Params {
  /** Number of mock candles to generate. */
  count: number
  /** Show the performance overlay. */
  perf: boolean
  /** Run the mock "other people" simulator (on unless `?sim=0`). */
  sim: boolean
  /** Force a quality tier (for measurement); null lets the app choose. */
  tier: Tier | null
  /** Let the governor step the tier down automatically (off with `?auto=0`). */
  auto: boolean
}

const DEFAULT_COUNT = 100
const MAX_COUNT = 2000

/** Reads `?count=N&perf=1&sim=0&tier=low&auto=0`. Anything out of range falls back to the default. */
export function parseParams(search: string): Params {
  const q = new URLSearchParams(search)
  const raw = q.get('count')
  const tier = q.get('tier')
  const n = raw !== null && /^\d+$/.test(raw) ? Number(raw) : NaN
  return {
    count: Number.isInteger(n) && n >= 1 && n <= MAX_COUNT ? n : DEFAULT_COUNT,
    perf: q.get('perf') === '1',
    sim: q.get('sim') !== '0',
    tier: tier === 'low' || tier === 'medium' || tier === 'high' ? tier : null,
    auto: q.get('auto') !== '0',
  }
}
