import { WORLD } from '../engine/tokens'

const MARGIN = 150
const MIN_SPACING = 40

export interface Spot {
  x: number
  y: number
}

const clampX = (x: number) => Math.min(WORLD.width - MARGIN, Math.max(MARGIN, x))
const clampY = (y: number) => Math.min(WORLD.height - MARGIN, Math.max(MARGIN, y))

/**
 * A free spot on the lake near `hint` (where the person is looking). Tries rings of growing
 * radius; if the lake is completely full it returns the candidate farthest from any candle.
 * This stands in for the server choosing the position from a client-sent hint.
 */
export function pickSpot(hint: Spot, others: readonly Spot[], rng: () => number): Spot {
  const farFromOthers = (p: Spot) => others.every((o) => Math.hypot(o.x - p.x, o.y - p.y) >= MIN_SPACING)
  let best: Spot = { x: clampX(hint.x), y: clampY(hint.y) }
  let bestGap = -1

  for (let radius = 0; radius <= 1600; radius += 40) {
    const tries = radius === 0 ? 1 : 12
    for (let i = 0; i < tries; i++) {
      const a = rng() * Math.PI * 2
      const p = { x: clampX(hint.x + Math.cos(a) * radius), y: clampY(hint.y + Math.sin(a) * radius) }
      if (farFromOthers(p)) return p
      const gap = others.reduce((m, o) => Math.min(m, Math.hypot(o.x - p.x, o.y - p.y)), Infinity)
      if (gap > bestGap) {
        bestGap = gap
        best = p
      }
    }
  }
  return best
}
