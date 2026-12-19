import { BODY_HEIGHT } from './tokens3d'

/** Height of the flame above the top of the body, in scene units. */
const FLAME_EXTRA = 1.2

/**
 * The candle nearest to a screen point, or -1. Each candle is the vertical segment from its water line
 * to the top of its flame, projected to the screen, so a click anywhere on the candle (not only on one
 * point) counts, at any camera angle. Distance is in screen pixels. `project` writes the screen position
 * of a scene point into `out` and returns false when the point is behind the camera.
 */
export function pickOnScreen(
  positions: Float32Array,
  heightFrac: Float32Array,
  count: number,
  project: (x: number, y: number, z: number, out: { x: number; y: number }) => boolean,
  sx: number,
  sy: number,
  radiusPx: number,
): number {
  const a = { x: 0, y: 0 }
  const b = { x: 0, y: 0 }
  let best = -1
  let bestD2 = radiusPx * radiusPx
  for (let i = 0; i < count; i++) {
    const x = positions[i * 3]
    const z = positions[i * 3 + 2]
    if (!project(x, 0, z, a) || !project(x, BODY_HEIGHT * heightFrac[i] + FLAME_EXTRA, z, b)) continue
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len2 = dx * dx + dy * dy
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((sx - a.x) * dx + (sy - a.y) * dy) / len2))
    const d2 = (sx - (a.x + t * dx)) ** 2 + (sy - (a.y + t * dy)) ** 2
    if (d2 <= bestD2) {
      bestD2 = d2
      best = i
    }
  }
  return best
}
