export interface HitPoint {
  id: string
  x: number
  y: number
}

/** Selection radius in world units: at least 22 screen pixels at any zoom (easy to tap far candles). */
export function hitRadiusWorld(zoom: number): number {
  return 22 / zoom
}

/** Nearest point within `radius` of (wx, wy); the first one wins a tie. Null when none is close. */
export function nearestCandle(points: HitPoint[], wx: number, wy: number, radius: number): string | null {
  let best: string | null = null
  let bestD = radius * radius
  for (const p of points) {
    const d = (p.x - wx) * (p.x - wx) + (p.y - wy) * (p.y - wy)
    if (d <= bestD && (best === null || d < bestD)) {
      best = p.id
      bestD = d
    }
  }
  return best
}
