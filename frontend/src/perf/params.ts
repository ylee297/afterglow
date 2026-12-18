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
  /** Place the camera at world (x, y) with this zoom, for repeatable views. */
  cam: { x: number; y: number; zoom: number } | null
  /** Which rendering engine to use: M1's PixiJS (default) or the Three.js one (`?engine=3d`). */
  engine: 'pixi' | 'three'
}

const DEFAULT_COUNT = 100
const MAX_COUNT = 2000

/** Reads `?count=N&perf=1&sim=0&tier=low&auto=0&cam=x,y,zoom&engine=3d`. Anything out of range falls back to the default. */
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
    cam: parseCam(q.get('cam')),
    engine: q.get('engine') === '3d' ? 'three' : 'pixi',
  }
}

function parseCam(raw: string | null): Params['cam'] {
  if (!raw) return null
  const parts = raw.split(',')
  if (parts.length !== 3 || parts.some((p) => p.trim() === '')) return null
  const [x, y, zoom] = parts.map(Number)
  if (![x, y, zoom].every(Number.isFinite) || zoom <= 0) return null
  return { x, y, zoom }
}
