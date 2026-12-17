export interface Flicker {
  scaleY: number
  skewX: number
  alpha: number
}

const NEUTRAL: Flicker = { scaleY: 1, skewX: 0, alpha: 1 }

/**
 * Flame wobble for one candle at time `tSec`. Sums sines with unrelated frequencies so the
 * motion never visibly repeats; `phase` decorrelates candles; `wind` (-1..1) leans the flame;
 * `amp` scales every deviation (0 is perfectly still, used for calm mode).
 */
export function flicker(tSec: number, phase: number, wind: number, amp = 1): Flicker {
  if (amp === 0) return { ...NEUTRAL }
  const a =
    0.5 * Math.sin(tSec * 6.1 + phase) +
    0.3 * Math.sin(tSec * 9.7 + phase * 1.7) +
    0.2 * Math.sin(tSec * 2.3 + phase * 0.6)
  const b = 0.5 + 0.5 * (0.6 * Math.sin(tSec * 7.3 + phase * 2.3) + 0.4 * Math.sin(tSec * 3.7 + phase))
  const s = 0.6 * Math.sin(tSec * 4.1 + phase * 1.3) + 0.4 * Math.sin(tSec * 8.9 + phase * 0.7)
  return {
    scaleY: 1 + 0.12 * a * amp,
    skewX: amp * (0.12 * s + 0.15 * wind),
    alpha: 1 - 0.15 * b * amp,
  }
}

/** One slowly changing wind value shared by every flame, in [-1, 1]. */
export function windAt(tSec: number): number {
  return 0.6 * Math.sin(tSec / 17) + 0.4 * Math.sin(tSec / 41 + 1)
}
