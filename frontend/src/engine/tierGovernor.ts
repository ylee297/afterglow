import type { Tier } from './tokens'

export interface GovernorOptions {
  /** Frames from this long a stretch are judged together. */
  windowMs?: number
  /** Drop a tier when the 95th percentile frame time in the window is above this. */
  p95LimitMs?: number
  /** After a drop, wait this long (ignoring frames) before judging again. */
  cooldownMs?: number
  /** Do not judge on fewer frames than this. */
  minSamples?: number
}

const NEXT_DOWN: Record<Tier, Tier | null> = { high: 'medium', medium: 'low', low: null }

/**
 * Watches real frame times and steps the quality tier down when the device cannot keep up.
 * It never steps back up on its own: bouncing between tiers would be more noticeable than
 * staying a little plainer. Starting values; tune them from measurements.
 */
export class TierGovernor {
  private current: Tier
  private readonly windowMs: number
  private readonly p95LimitMs: number
  private readonly cooldownMs: number
  private readonly minSamples: number
  private samples: { t: number; ms: number }[] = []
  private cooldownUntil = -Infinity

  constructor(initial: Tier, opts: GovernorOptions = {}) {
    this.current = initial
    this.windowMs = opts.windowMs ?? 3000
    this.p95LimitMs = opts.p95LimitMs ?? 25
    this.cooldownMs = opts.cooldownMs ?? 5000
    this.minSamples = opts.minSamples ?? 60
  }

  get tier(): Tier {
    return this.current
  }

  /** Record one frame (its duration, and the time it ended). Returns the new tier if it dropped. */
  observe(frameMs: number, nowMs: number): Tier | null {
    if (nowMs < this.cooldownUntil) return null
    this.samples.push({ t: nowMs, ms: frameMs })
    const cutoff = nowMs - this.windowMs
    while (this.samples.length > 0 && this.samples[0].t < cutoff) this.samples.shift()

    const down = NEXT_DOWN[this.current]
    if (!down) return null
    if (this.samples.length < this.minSamples) return null
    if (nowMs - this.samples[0].t < this.windowMs * 0.9) return null

    const sorted = this.samples.map((s) => s.ms).sort((a, b) => a - b)
    const p95 = sorted[Math.max(1, Math.ceil(0.95 * sorted.length)) - 1]
    if (p95 <= this.p95LimitMs) return null

    this.current = down
    this.samples = []
    this.cooldownUntil = nowMs + this.cooldownMs
    return down
  }
}

/** A first guess from hardware hints; the governor corrects it from measured frame times. */
export function pickInitialTier(hints: { cores?: number; memoryGB?: number }): Tier {
  const { cores, memoryGB } = hints
  if ((cores !== undefined && cores <= 2) || (memoryGB !== undefined && memoryGB <= 2)) return 'low'
  if ((cores !== undefined && cores <= 4) || (memoryGB !== undefined && memoryGB <= 4)) return 'medium'
  return 'high'
}
