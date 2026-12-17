import type { Camera } from '../camera'
import type { TierSettings } from '../tokens'

/** Per-frame inputs shared by all layers. */
export interface FrameContext {
  camera: Camera
  /** Seconds since the engine started (for slow periodic motion). */
  timeSec: number
  /** Server-clock time in epoch ms (for lifetimes). */
  nowMs: number
  /** Shared slow wind, -1..1. */
  wind: number
  /** Simulated step, already clamped. */
  dtMs: number
  reducedMotion: boolean
  tier: TierSettings
  screen: { width: number; height: number }
}
