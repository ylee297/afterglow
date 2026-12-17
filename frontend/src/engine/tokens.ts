// Single source of truth for visual and product constants.
// Values are starting points from docs/VISUAL.md and are meant to be tuned by eye.
import type { Emotion } from '../types/candle'

const HOUR = 3_600_000

export const INITIAL_LIFE_MS = 24 * HOUR
export const SUPPORT_EXTENSION_MS = 1 * HOUR
export const MAX_LIFE_MS = 7 * 24 * HOUR

export const WORLD = { width: 4000, height: 2400 } as const
export const ZOOM = { min: 0.5, max: 3, margin: 200, marginTop: 420 } as const

export const PALETTE = {
  zenith: '#060A1C',
  midnight: '#0E1636',
  duskViolet: '#2A2150',
  shore: '#04060F',
  mist: '#3A4A7A',
  starlight: '#CFD8FF',
  candlelight: '#FFC468',
} as const

/** Secondary text on panels; must keep AA contrast (see contrast.test.ts). */
export const META_TEXT = '#9AA6D4'

/** Error text on panels and sheets. */
export const ERROR_TEXT = '#FF9A8A'

export const EMOTION_HEX: Record<Emotion, string> = {
  peace: '#E9ECF5',
  hope: '#FFD35C',
  love: '#F2546E',
  comfort: '#6FA8FF',
  remembrance: '#A98BFF',
  healing: '#5FD6A0',
  gratitude: '#FF9A4A',
}

export function hexToInt(hex: string): number {
  return parseInt(hex.replace('#', ''), 16)
}

export const EMOTION_COLORS: Record<Emotion, number> = {
  peace: hexToInt(EMOTION_HEX.peace),
  hope: hexToInt(EMOTION_HEX.hope),
  love: hexToInt(EMOTION_HEX.love),
  comfort: hexToInt(EMOTION_HEX.comfort),
  remembrance: hexToInt(EMOTION_HEX.remembrance),
  healing: hexToInt(EMOTION_HEX.healing),
  gratitude: hexToInt(EMOTION_HEX.gratitude),
}

export type Tier = 'high' | 'medium' | 'low'

export interface TierSettings {
  /** Upper bound for the renderer resolution (device pixel ratio cap). */
  resolutionCap: number
  antialias: boolean
  /** Hard cap on live particles (fireflies, motes, smoke). */
  particleCap: number
  /** 1 = full speed, 0 = frozen. */
  waterMotion: number
  fogMotion: boolean
  /** Which candles draw a reflection streak. */
  reflections: 'all' | 'nearMid' | 'near'
  /** 0 = uncapped (display refresh rate). */
  fpsCap: number
}

export const TIERS: Record<Tier, TierSettings> = {
  high: {
    resolutionCap: 2,
    antialias: true,
    particleCap: 400,
    waterMotion: 1,
    fogMotion: true,
    reflections: 'all',
    fpsCap: 0,
  },
  medium: {
    resolutionCap: 1.75,
    antialias: true,
    particleCap: 150,
    waterMotion: 0.5,
    fogMotion: false,
    reflections: 'nearMid',
    fpsCap: 0,
  },
  low: {
    resolutionCap: 1.25,
    antialias: false,
    particleCap: 0,
    waterMotion: 0,
    fogMotion: false,
    reflections: 'near',
    fpsCap: 30,
  },
}
