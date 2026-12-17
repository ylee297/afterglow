import { MAX_LIFE_MS } from './tokens'

const STUB = 0.12

/** Milliseconds of life left; never negative, and an invalid expiry counts as out. */
export function remainingMs(expiresAt: number, now: number): number {
  const r = expiresAt - now
  return Number.isFinite(r) && r > 0 ? r : 0
}

/** Candle height as a fraction of full height (0.12 stub .. 1 at seven days). */
export function heightFraction(remaining: number): number {
  if (!Number.isFinite(remaining) || remaining <= 0) return STUB
  const r = Math.min(remaining, MAX_LIFE_MS)
  return STUB + (1 - STUB) * Math.sqrt(r / MAX_LIFE_MS)
}
