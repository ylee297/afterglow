/** A pointer that moved this little between down and up is a tap, not a drag. */
export function isTap(downX: number, downY: number, upX: number, upY: number, thresholdPx = 6): boolean {
  return Math.hypot(upX - downX, upY - downY) <= thresholdPx
}

const WINDOW_MS = 100

/** Estimates release velocity (px/ms) from the last ~100 ms of pointer samples. */
export class VelocityTracker {
  private samples: { x: number; y: number; t: number }[] = []

  add(x: number, y: number, tMs: number): void {
    this.samples.push({ x, y, t: tMs })
    const cutoff = tMs - WINDOW_MS
    while (this.samples.length > 2 && this.samples[0].t < cutoff) this.samples.shift()
  }

  /** Velocity at `nowMs` (defaults to the last sample): zero if the pointer rested before then. */
  velocity(nowMs?: number): { vx: number; vy: number } {
    if (this.samples.length < 2) return { vx: 0, vy: 0 }
    const last = this.samples[this.samples.length - 1]
    if (nowMs !== undefined && nowMs - last.t > WINDOW_MS) return { vx: 0, vy: 0 }
    const recent = this.samples.filter((s) => s.t >= last.t - WINDOW_MS)
    if (recent.length < 2) return { vx: 0, vy: 0 }
    const first = recent[0]
    const dt = last.t - first.t
    if (dt <= 0) return { vx: 0, vy: 0 }
    return { vx: (last.x - first.x) / dt, vy: (last.y - first.y) / dt }
  }

  reset(): void {
    this.samples = []
  }
}
