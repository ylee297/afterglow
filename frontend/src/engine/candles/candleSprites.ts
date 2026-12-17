import { Sprite } from 'pixi.js'
import type { CandleSummary } from '../../types/candle'
import { depthHaze, depthScale } from '../depth'
import { heightFraction, remainingMs } from '../lifetime'
import type { BakedTextures } from '../textures'
import { EMOTION_COLORS, PALETTE, WORLD, hexToInt } from '../tokens'

/** Candle geometry in world units at depth scale 1. */
export const SIZE = {
  bodyW: 16,
  bodyFull: 46,
  floatW: 34,
  floatH: 12,
  flameW: 16,
  flameH: 32,
  glow: 320,
  reflectW: 24,
  reflectH: 120,
} as const

export type Lod = 'hidden' | 'far' | 'mid' | 'near'

const WARM_WHITE = 0xfff1d0

function lerpColor(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255
  const ag = (a >> 8) & 255
  const ab = a & 255
  const r = Math.round(ar + (((b >> 16) & 255) - ar) * t)
  const g = Math.round(ag + (((b >> 8) & 255) - ag) * t)
  const bl = Math.round(ab + ((b & 255) - ab) * t)
  return (r << 16) | (g << 8) | bl
}

/** Everything drawn for one candle, plus its slowly changing animation state. */
export class CandleView {
  summary: CandleSummary
  readonly float: Sprite
  readonly body: Sprite
  readonly flame: Sprite
  readonly glow: Sprite
  readonly reflection: Sprite

  /** Depth scale and haze are fixed by the candle's resting position. */
  readonly scale: number
  readonly haze: number
  readonly lightColor: number

  readonly flickerPhase: number
  readonly bobPeriod: number
  readonly bobPhase: number
  readonly driftPeriod: number
  readonly driftPhase: number
  readonly breathPeriod: number

  heightCur: number
  lod: Lod = 'hidden'

  /** Ignite: 0..appearMs, then fully lit. appearMs 0 means already lit. */
  appearMs = 0
  appearT = 0
  /** Swell: counts down a delay (negative), then runs 0..swellDur; null when idle. */
  swellT: number | null = null
  swellDur = 1200
  /** Going out (expired or deleted); the view is removed when `t` reaches `dur`. */
  dying: { t: number; dur: number; smoke: boolean; emitted: number; reason: 'expired' | 'deleted' } | null = null

  constructor(summary: CandleSummary, tex: BakedTextures, index: number, nowMs: number, appearMs = 0) {
    this.summary = summary
    this.appearMs = appearMs
    this.scale = depthScale(summary.y, WORLD.height)
    this.haze = depthHaze(summary.y, WORLD.height)
    this.lightColor = lerpColor(EMOTION_COLORS[summary.emotion], hexToInt(PALETTE.candlelight), 0.35)

    // Per-candle variation from the index (stable and cheap): no two candles move in step.
    const k = index + 1
    this.flickerPhase = (k * 2.399963) % (Math.PI * 2)
    this.bobPeriod = 6 + ((k * 37) % 60) / 10
    this.bobPhase = (k * 1.618) % (Math.PI * 2)
    this.driftPeriod = 8 + ((k * 53) % 50) / 10
    this.driftPhase = (k * 0.7311) % (Math.PI * 2)
    this.breathPeriod = 4 + ((k * 29) % 30) / 10

    this.heightCur = heightFraction(remainingMs(summary.expiresAt, nowMs))

    this.reflection = new Sprite(tex.reflection)
    this.reflection.anchor.set(0.5, 0)
    this.reflection.tint = this.lightColor

    this.float = new Sprite(tex.float)
    this.float.anchor.set(0.5)
    this.body = new Sprite(tex.body)
    this.body.anchor.set(0.5, 1)
    const hazeTint = lerpColor(0xffffff, hexToInt(PALETTE.mist), this.haze * 0.7)
    this.float.tint = hazeTint
    this.body.tint = hazeTint
    this.float.alpha = this.body.alpha = 1 - this.haze * 0.5
    // Nearer candles draw over farther ones; set once, since drift is far smaller than spacing.
    this.float.zIndex = Math.round(summary.y * 2)
    this.body.zIndex = Math.round(summary.y * 2) + 1

    this.glow = new Sprite(tex.glow)
    this.glow.anchor.set(0.5)
    this.glow.tint = this.lightColor

    this.flame = new Sprite(tex.flame)
    this.flame.anchor.set(0.5, 0.92)
    this.flame.tint = WARM_WHITE

    this.setLod('hidden')
  }

  setLod(lod: Lod, reflectionVisible = false, lit = true): void {
    this.lod = lod
    const detailed = lod === 'mid' || lod === 'near'
    const any = lod !== 'hidden'
    this.glow.visible = any && lit
    this.reflection.visible = any && lit && reflectionVisible
    this.float.visible = detailed
    this.body.visible = detailed
    this.flame.visible = detailed && lit
  }

  destroy(): void {
    for (const s of [this.reflection, this.float, this.body, this.glow, this.flame]) s.destroy()
  }
}
