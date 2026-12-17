/** At most `maxPerSecond` effects of each kind may start in any 1 second; the rest are skipped. */
export class EffectBudget {
  private readonly maxPerSecond: number
  private readonly stamps = new Map<string, number[]>()

  constructor(maxPerSecond = 3) {
    this.maxPerSecond = maxPerSecond
  }

  tryTake(kind: string, nowMs: number): boolean {
    const list = (this.stamps.get(kind) ?? []).filter((t) => nowMs - t < 1000)
    if (list.length >= this.maxPerSecond) {
      this.stamps.set(kind, list)
      return false
    }
    list.push(nowMs)
    this.stamps.set(kind, list)
    return true
  }
}

/** Remembers keys for a short window, so repeated events on the same thing can be merged. */
export class RecentSet {
  private readonly windowMs: number
  private readonly seen = new Map<string, number>()

  constructor(windowMs = 1000) {
    this.windowMs = windowMs
  }

  /** True if `key` was seen within the window; otherwise records it and returns false. */
  hit(key: string, nowMs: number): boolean {
    const last = this.seen.get(key)
    if (last !== undefined && nowMs - last < this.windowMs) return true
    this.seen.set(key, nowMs)
    if (this.seen.size > 512) {
      for (const [k, t] of this.seen) if (nowMs - t >= this.windowMs) this.seen.delete(k)
    }
    return false
  }
}
