import type { CandleSummary } from '../types/candle'
import type { ServerClock } from './clock'
import type { Tier } from './tokens'

export interface EngineEvents {
  onSelect(id: string | null): void
  onExpire(id: string): void
  onTierChange(tier: Tier): void
  onContextLost(): void
  onContextRestored(): void
}

export interface EngineOptions {
  events: EngineEvents
  clock: ServerClock
  reducedMotion: boolean
  tier?: Tier
  /** Step the tier down automatically when frames are slow (default true). */
  autoTier?: boolean
}

export interface EngineStats {
  fps: number
  p50: number
  p95: number
  updateP50: number
  updateP95: number
  candles: number
  tier: Tier
  resolution: number
}

/** Where the view is centred, in world coordinates, and a way to move it. */
export interface ViewCentre {
  readonly x: number
  readonly y: number
  focusOn(wx: number, wy: number, opts?: { zoom?: number; durationMs?: number; instant?: boolean }): void
}

/** What React and the overlay use. Both the PixiJS and the Three.js engine implement it. */
export interface LakeEngine {
  readonly canvas: HTMLCanvasElement
  readonly clock: ServerClock
  readonly camera: ViewCentre
  readonly currentTier: Tier
  readonly isReducedMotion: boolean
  readonly lastFrameDurationMs: number
  readonly resolution: number
  readonly candleCount: number
  readonly selected: string | null
  setCandles(list: CandleSummary[]): void
  addCandle(c: CandleSummary, opts?: { own?: boolean }): void
  updateCandle(
    id: string,
    patch: Partial<Pick<CandleSummary, 'expiresAt' | 'supportCount'>>,
    cause: 'own' | 'other',
  ): void
  removeCandle(id: string, reason: 'expired' | 'deleted'): void
  selectCandle(id: string | null, opts?: { glide?: boolean; notify?: boolean }): void
  zoomBy(factor: number): void
  panBy(dxScreen: number, dyScreen: number): void
  getCandle(id: string): CandleSummary | null
  getAllCandles(): CandleSummary[]
  getCandlePositions(): { x: number; y: number }[]
  getStats(): EngineStats
  resetStats(): void
  setReducedMotion(on: boolean): void
  setTier(t: Tier): void
  destroy(): void
}
