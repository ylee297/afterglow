import { EMOTIONS, type CandleSummary } from '../types/candle'
import { MAX_LIFE_MS, WORLD } from '../engine/tokens'
import { createRng } from './rng'

const MARGIN = 150
const MIN_SPACING = 40
const MIN_REMAINING_MS = 20 * 60_000
const DAY_MS = 24 * 3_600_000

/**
 * Deterministic mock lake: candles on a jittered grid (so spacing is guaranteed), with
 * lifetimes skewed toward the 24 hour mark. Same seed gives the same lake.
 */
export function generateCandles(count: number, seed: number, now: number): CandleSummary[] {
  if (count <= 0) return []
  const rng = createRng(seed)

  const width = WORLD.width - 2 * MARGIN
  const height = WORLD.height - 2 * MARGIN
  const cells = Math.ceil(count * 1.3)
  const cols = Math.ceil(Math.sqrt((cells * width) / height))
  const rows = Math.ceil(cells / cols)
  const cellW = width / cols
  const cellH = height / rows
  const jitter = Math.max(0, (Math.min(cellW, cellH) - MIN_SPACING) / 2 - 0.5)

  // Pick `count` cells at random (Fisher-Yates on the cell indices).
  const order = Array.from({ length: cols * rows }, (_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }

  const list: CandleSummary[] = []
  for (let n = 0; n < count; n++) {
    const cell = order[n]
    const cx = MARGIN + ((cell % cols) + 0.5) * cellW
    const cy = MARGIN + (Math.floor(cell / cols) + 0.5) * cellH
    const remaining = MIN_REMAINING_MS + (MAX_LIFE_MS - MIN_REMAINING_MS) * Math.pow(rng(), 3)
    const maxAge = Math.min(3 * DAY_MS, MAX_LIFE_MS - remaining)
    const age = 60_000 + rng() * Math.max(0, maxAge - 60_000)
    list.push({
      id: `c${seed}-${n}`,
      x: cx + (rng() * 2 - 1) * jitter,
      y: cy + (rng() * 2 - 1) * jitter,
      emotion: EMOTIONS[Math.floor(rng() * EMOTIONS.length)],
      createdAt: now - age,
      expiresAt: now + remaining,
      supportCount: Math.floor(rng() * rng() * 12),
    })
  }
  return list
}
