const CELL = 4

/** Spatial grid over candle positions (XZ plane) for nearest-candidate lookups. */
export class CandleGrid {
  private cells = new Map<number, number[]>()
  private pos: Float32Array = new Float32Array(0)
  private count = 0

  rebuild(positions: Float32Array, count: number): void {
    this.pos = positions
    this.count = count
    this.cells = new Map()
    for (let i = 0; i < count; i++) {
      const key = this.key(Math.floor(positions[i * 3] / CELL), Math.floor(positions[i * 3 + 2] / CELL))
      const cell = this.cells.get(key)
      if (cell) cell.push(i)
      else this.cells.set(key, [i])
    }
  }

  /** Index of the closest candle within `maxDist` of (x, z), or -1. */
  nearest(x: number, z: number, maxDist: number): number {
    if (this.count === 0 || !(maxDist >= 0)) return -1
    const span = Math.ceil(maxDist / CELL)
    // A huge radius would visit more cells than there are candles: scan the candles instead.
    if (!Number.isFinite(span) || (2 * span + 1) ** 2 > this.count) return this.scan(x, z, maxDist)
    const cx = Math.floor(x / CELL)
    const cz = Math.floor(z / CELL)
    let best = -1
    let bd = maxDist * maxDist
    for (let gx = cx - span; gx <= cx + span; gx++) {
      for (let gz = cz - span; gz <= cz + span; gz++) {
        const cell = this.cells.get(this.key(gx, gz))
        if (!cell) continue
        for (const i of cell) {
          const d = (this.pos[i * 3] - x) ** 2 + (this.pos[i * 3 + 2] - z) ** 2
          if (d < bd || (d === bd && (best === -1 || i < best))) {
            bd = d
            best = i
          }
        }
      }
    }
    return best
  }

  private scan(x: number, z: number, maxDist: number): number {
    let best = -1
    let bd = Number.isFinite(maxDist) ? maxDist * maxDist : Infinity
    for (let i = 0; i < this.count; i++) {
      const d = (this.pos[i * 3] - x) ** 2 + (this.pos[i * 3 + 2] - z) ** 2
      if (d <= bd) {
        bd = d
        best = i
      }
    }
    return best
  }

  private key(gx: number, gz: number): number {
    return (gx + 32768) * 65536 + (gz + 32768)
  }
}

/** Scene-space radius that equals `minPx` screen pixels at `distance` from the camera. */
export function pickRadiusScene(distance: number, viewportHeightPx: number, fovDeg: number, minPx = 22): number {
  const perPx = (2 * distance * Math.tan((fovDeg * Math.PI) / 360)) / viewportHeightPx
  return minPx * perPx
}
