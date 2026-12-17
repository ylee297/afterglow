const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** Far candles (small y) are smaller: 0.35 at the horizon up to 1.0 at the near shore. */
export function depthScale(y: number, worldHeight: number): number {
  return 0.35 + (1 - 0.35) * clamp01(y / worldHeight)
}

/** Far candles are hazier: 0.65 at the horizon down to 0 at the near shore. */
export function depthHaze(y: number, worldHeight: number): number {
  return 0.65 * (1 - clamp01(y / worldHeight))
}
