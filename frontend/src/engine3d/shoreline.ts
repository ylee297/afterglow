import { createRng } from '../mock/rng'
import { WORLD } from '../engine/tokens'

export interface Pt {
  x: number
  y: number
}

/** Distance (world px) from the shore at which the water counts as fully deep. */
export const MASK_DEPTH_WORLD = 500

/**
 * The same irregular shoreline as the M1 engine, in world pixels: an inset rounded rectangle whose
 * inset varies between 70 and 140 units, so every candle (placed at least 150 units in) stays on the water.
 */
export function makeShoreline(): Pt[] {
  const { width: W, height: H } = WORLD
  const rng = createRng(101)
  const phases = [rng() * 6.28, rng() * 6.28, rng() * 6.28]
  const out: Pt[] = []
  const steps = 160
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2
    const cosA = Math.cos(a)
    const sinA = Math.sin(a)
    const inset =
      70 + 70 * (0.5 + 0.3 * Math.sin(a * 3 + phases[0]) + 0.15 * Math.sin(a * 7 + phases[1]) + 0.05 * Math.sin(a * 13 + phases[2]))
    const hw = W / 2 - inset
    const hh = H / 2 - inset
    const k = 4
    out.push({
      x: W / 2 + Math.sign(cosA) * Math.pow(Math.abs(cosA), 2 / k) * hw,
      y: H / 2 + Math.sign(sinA) * Math.pow(Math.abs(sinA), 2 / k) * hh,
    })
  }
  return out
}

export function pointInPolygon(x: number, y: number, poly: readonly Pt[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

export function distanceToPolygon(x: number, y: number, poly: readonly Pt[]): number {
  let best = Infinity
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j]
    const b = poly[i]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len2 = dx * dx + dy * dy
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len2))
    const d = Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy))
    if (d < best) best = d
  }
  return best
}

/**
 * A `size` by `size` depth mask over the whole world: 0 outside the lake, rising to 255 at
 * `MASK_DEPTH_WORLD` from the shore. Row j is world y, column i is world x.
 */
export function buildShoreMask(size: number, shore: readonly Pt[]): Uint8Array {
  const out = new Uint8Array(size * size)
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = ((i + 0.5) / size) * WORLD.width
      const y = ((j + 0.5) / size) * WORLD.height
      if (!pointInPolygon(x, y, shore)) continue
      const d = distanceToPolygon(x, y, shore)
      out[j * size + i] = Math.round(Math.min(1, d / MASK_DEPTH_WORLD) * 255)
    }
  }
  return out
}
