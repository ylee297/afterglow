import type { ServerClock } from '../engine/clock'
import { MAX_LIFE_MS, INITIAL_LIFE_MS, SUPPORT_EXTENSION_MS, WORLD } from '../engine/tokens'
import { EMOTIONS, type CandleSummary } from '../types/candle'
import { createRng } from './rng'

export interface SimulatorTarget {
  addCandle(c: CandleSummary, opts?: { own?: boolean }): void
  updateCandle(
    id: string,
    patch: Partial<Pick<CandleSummary, 'expiresAt' | 'supportCount'>>,
    cause: 'own' | 'other',
  ): void
  removeCandle(id: string, reason: 'expired' | 'deleted'): void
}

export interface SimulatorOptions {
  clock: ServerClock
  seed: number
  /** Average number of events per minute. */
  ratePerMin: number
  /** The candles already in the lake. */
  initial: CandleSummary[]
  /** Candles the simulator must leave alone (for example, the one being read). */
  isProtected?: (id: string) => boolean
  /** The live state of a candle (null if it is gone), so the simulator never overwrites newer data. */
  current?: (id: string) => CandleSummary | null
}

const MARGIN = 150
const MIN_SPACING = 40

/**
 * Mock "other people": now and then a candle appears, one is supported, one is deleted.
 * Returns a function that stops it. Deterministic for a seed (given the same clock).
 */
export function startSimulator(target: SimulatorTarget, opts: SimulatorOptions): () => void {
  const rng = createRng(opts.seed)
  const known = opts.initial.map((c) => ({ ...c }))
  let next = 0
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined

  const alive = (now: number) =>
    known.filter((c) => c.expiresAt > now && !(opts.isProtected?.(c.id) ?? false))

  function add(now: number) {
    for (let attempt = 0; attempt < 20; attempt++) {
      const x = MARGIN + rng() * (WORLD.width - 2 * MARGIN)
      const y = MARGIN + rng() * (WORLD.height - 2 * MARGIN)
      if (known.some((c) => Math.hypot(c.x - x, c.y - y) < MIN_SPACING)) continue
      const c: CandleSummary = {
        id: `s${opts.seed}-${next++}`,
        x,
        y,
        emotion: EMOTIONS[Math.floor(rng() * EMOTIONS.length)],
        createdAt: now,
        expiresAt: now + INITIAL_LIFE_MS,
        supportCount: 0,
      }
      known.push(c)
      target.addCandle(c, { own: false })
      return
    }
  }

  function support(now: number) {
    const candidates = alive(now).filter((c) => c.expiresAt < c.createdAt + MAX_LIFE_MS)
    if (candidates.length === 0) return
    const c = candidates[Math.floor(rng() * candidates.length)]
    const live = opts.current ? opts.current(c.id) : c
    if (!live) {
      known.splice(known.indexOf(c), 1)
      return
    }
    c.expiresAt = Math.min(live.expiresAt + SUPPORT_EXTENSION_MS, c.createdAt + MAX_LIFE_MS)
    c.supportCount = live.supportCount + 1
    target.updateCandle(c.id, { expiresAt: c.expiresAt, supportCount: c.supportCount }, 'other')
  }

  function remove(now: number) {
    const candidates = alive(now)
    if (candidates.length === 0) return
    const c = candidates[Math.floor(rng() * candidates.length)]
    known.splice(known.indexOf(c), 1)
    if (opts.current && !opts.current(c.id)) return // already gone
    target.removeCandle(c.id, 'deleted')
  }

  function tick() {
    if (stopped) return
    const now = opts.clock.now()
    const r = rng()
    if (r < 0.5) add(now)
    else if (r < 0.9) support(now)
    else remove(now)
    schedule()
  }

  function schedule() {
    const mean = 60_000 / Math.max(0.01, opts.ratePerMin)
    timer = setTimeout(tick, -Math.log(1 - rng()) * mean)
  }

  schedule()
  return () => {
    stopped = true
    if (timer !== undefined) clearTimeout(timer)
  }
}
