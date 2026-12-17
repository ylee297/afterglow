import type { Container } from 'pixi.js'
import type { CandleSummary } from '../../types/candle'
import type { Effects } from '../effects'
import { flicker } from '../flame'
import type { HitPoint } from '../hit'
import { dropExpired, heightFraction, remainingMs } from '../lifetime'
import type { FrameContext } from '../layers/types'
import type { BakedTextures } from '../textures'
import { CandleView, SIZE, type Lod } from './candleSprites'

const TAU = Math.PI * 2
/** Candles this far outside the view (world units) are not updated. */
const CULL_PAD = 160
/** On-screen full-size candle height (px) where detail levels switch. */
const LOD_MID_PX = 12
const LOD_NEAR_PX = 40
/** Flame amplitude in calm mode: a barely moving glow rather than none at all. */
const CALM_AMP = 0.2
const EXPIRE_MS = 4500
const DELETE_MS = 1500

const easeOutCubic = (p: number) => 1 - Math.pow(1 - p, 3)
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export interface CandleLayers {
  reflections: Container
  bodies: Container
  glows: Container
}

/** Owns every candle's sprites: builds them, animates the visible ones, culls the rest. */
export class CandleLayer {
  private readonly layers: CandleLayers
  private readonly tex: BakedTextures
  private readonly effects: Effects
  private views: CandleView[] = []
  private readonly byId = new Map<string, CandleView>()
  private nextIndex = 0
  private selectedId: string | null = null
  /** 0..1, eased: how strongly the selection spotlight is applied. */
  private selectionMix = 0
  /** Ids that ran out of time since the last `takeExpired()` (their going-out animation has begun). */
  private expired: string[] = []
  /** Ids whose removal finished since the last `takeRemoved()`. */
  private removed: { id: string; reason: 'expired' | 'deleted' }[] = []

  constructor(layers: CandleLayers, tex: BakedTextures, effects: Effects) {
    this.layers = layers
    this.tex = tex
    this.effects = effects
    layers.bodies.sortableChildren = true
  }

  get count(): number {
    return this.views.length
  }

  has(id: string): boolean {
    return this.byId.has(id)
  }

  setCandles(list: CandleSummary[], nowMs: number): void {
    for (const v of this.views) v.destroy()
    this.views = []
    this.byId.clear()
    this.nextIndex = 0
    // A candle that is already out is never shown lit, not even for a going-out animation.
    for (const c of dropExpired(list, nowMs)) this.attach(new CandleView(c, this.tex, this.nextIndex++, nowMs))
  }

  /** Add one candle; it ignites over `appearMs` (use a tiny value for "already lit"). */
  addCandle(c: CandleSummary, nowMs: number, appearMs: number): void {
    if (this.byId.has(c.id) || remainingMs(c.expiresAt, nowMs) <= 0) return
    this.attach(new CandleView(c, this.tex, this.nextIndex++, nowMs, appearMs))
  }

  /** Apply new numbers to a candle. Returns the view's position when it exists. */
  updateCandle(id: string, patch: Partial<Pick<CandleSummary, 'expiresAt' | 'supportCount'>>): boolean {
    const v = this.byId.get(id)
    if (!v || v.dying) return false // a candle that is going out takes no more light
    Object.assign(v.summary, patch)
    return true
  }

  /** Start the swell (glow pulse) after `delayMs`. */
  swell(id: string, delayMs: number): void {
    const v = this.byId.get(id)
    if (v) v.swellT = -delayMs
  }

  /** Begin going out. Returns false if the candle is unknown or already going out. */
  beginRemoval(id: string, reason: 'expired' | 'deleted'): boolean {
    const v = this.byId.get(id)
    if (!v || v.dying) return false
    v.dying = { t: 0, dur: reason === 'expired' ? EXPIRE_MS : DELETE_MS, smoke: reason === 'expired', emitted: 0, reason }
    return true
  }

  /** Ids that ran out of time since the last call. */
  takeExpired(): string[] {
    const ids = this.expired
    this.expired = []
    return ids
  }

  takeRemoved(): { id: string; reason: 'expired' | 'deleted' }[] {
    const r = this.removed
    this.removed = []
    return r
  }

  /** Resting positions of every candle (a point around the flame), for tap and hover tests. */
  getHitPoints(): HitPoint[] {
    return this.views.filter((v) => !v.dying).map((v) => ({
      id: v.summary.id,
      x: v.summary.x,
      y: v.summary.y - SIZE.bodyFull * v.scale * 0.6,
    }))
  }

  /** Resting positions of all candles that are not going out (for choosing a free spot). */
  getRestingPositions(): { x: number; y: number }[] {
    return this.views.filter((v) => !v.dying).map((v) => ({ x: v.summary.x, y: v.summary.y }))
  }

  getPosition(id: string): { x: number; y: number } | null {
    const v = this.byId.get(id)
    return v ? { x: v.summary.x, y: v.summary.y - SIZE.bodyFull * v.scale * 0.5 } : null
  }

  /** Copies of every candle that is not going out, for the accessible list. */
  getAllSummaries(): CandleSummary[] {
    return this.views.filter((v) => !v.dying).map((v) => ({ ...v.summary }))
  }

  getSummary(id: string): CandleSummary | null {
    return this.byId.get(id)?.summary ?? null
  }

  /** Flame position of a candle in world units, for effects aimed at it. */
  getFlamePosition(id: string): { x: number; y: number } | null {
    const v = this.byId.get(id)
    if (!v) return null
    const s = v.scale
    return { x: v.summary.x, y: v.summary.y - SIZE.floatH * s * 0.35 - SIZE.bodyFull * s * v.heightCur }
  }

  setSelected(id: string | null): void {
    this.selectedId = id
  }

  update(ctx: FrameContext): void {
    const { camera, timeSec, nowMs, wind, reducedMotion, tier } = ctx
    const r = camera.visibleRect()
    const x0 = r.x - CULL_PAD
    const x1 = r.x + r.width + CULL_PAD
    const y0 = r.y - CULL_PAD
    const y1 = r.y + r.height + CULL_PAD
    const amp = reducedMotion ? CALM_AMP : 1
    const ease = 1 - Math.exp(-ctx.dtMs / 400)
    const target = this.selectedId ? 1 : 0
    this.selectionMix += (target - this.selectionMix) * (1 - Math.exp(-ctx.dtMs / 250))
    if (Math.abs(target - this.selectionMix) < 0.001) this.selectionMix = target
    const mix = this.selectionMix
    let finished = false

    for (const v of this.views) {
      const c = v.summary
      const dt = ctx.dtMs

      // Time running out starts the going-out animation on that very frame (no unlit gap).
      if (!v.dying && remainingMs(c.expiresAt, nowMs) <= 0) {
        v.dying = { t: 0, dur: EXPIRE_MS, smoke: true, emitted: 0, reason: 'expired' }
        this.expired.push(c.id)
      }

      // Timers advance even when off screen, so state never stalls.
      if (v.appearMs > 0 && v.appearT < v.appearMs) v.appearT += dt
      if (v.swellT !== null) {
        v.swellT += dt
        if (v.swellT >= v.swellDur) v.swellT = null
      }
      if (v.dying) {
        v.dying.t += dt
        if (v.dying.t >= v.dying.dur) {
          this.removed.push({ id: c.id, reason: v.dying.reason })
          v.destroy()
          this.byId.delete(c.id)
          finished = true
          continue
        }
      }

      if (c.x < x0 || c.x > x1 || c.y < y0 || c.y > y1) {
        if (v.lod !== 'hidden') v.setLod('hidden')
        continue
      }

      const s = v.scale
      const fullPx = SIZE.bodyFull * s * camera.zoom
      const lod: Lod = fullPx < LOD_MID_PX ? 'far' : fullPx < LOD_NEAR_PX ? 'mid' : 'near'

      const remaining = remainingMs(c.expiresAt, nowMs)
      // A candle that is going out stays drawn (and lit) until its animation ends.
      const lit = remaining > 0 || v.dying !== null
      const reflect =
        tier.reflections === 'all' ||
        (tier.reflections === 'nearMid' && lod !== 'far') ||
        (tier.reflections === 'near' && lod === 'near')
      if (lod !== v.lod || v.glow.visible !== lit || v.reflection.visible !== (reflect && lit)) {
        v.setLod(lod, reflect, lit)
      }

      // Ease the burn-down height toward its target.
      if (!v.dying) v.heightCur += (heightFraction(remaining) - v.heightCur) * ease

      // Gentle bob and drift on the water (bounded, so spacing is never lost).
      const bx = reducedMotion ? c.x : c.x + Math.sin((timeSec / v.driftPeriod) * TAU + v.driftPhase) * 6
      const by = reducedMotion ? c.y : c.y + Math.sin((timeSec / v.bobPeriod) * TAU + v.bobPhase) * 2.5

      // Moment multipliers.
      const appear = v.appearMs > 0 ? easeOutCubic(Math.min(1, v.appearT / v.appearMs)) : 1
      const swellP = v.swellT !== null && v.swellT >= 0 ? v.swellT / v.swellDur : 0
      const swell = Math.sin(Math.PI * swellP)
      const dyingP = v.dying ? v.dying.t / v.dying.dur : 0
      const bodyFade = v.dying ? 1 - smoothstep(0.7, 1, dyingP) : 1
      const flameOut = v.dying ? 1 - smoothstep(0.55, 1, dyingP) : 1
      const glowFade = v.dying ? Math.pow(1 - dyingP, 1.2) : 1

      const floatLift = SIZE.floatH * s * 0.35
      const bodyH = SIZE.bodyFull * s * v.heightCur
      const flameY = by - floatLift - bodyH + SIZE.flameH * s * 0.12
      // The flame gutters while going out: the wobble grows, then it shrinks away.
      const flickerAmp = lod === 'far' ? 0 : amp * (v.dying ? 1 + 3 * Math.min(1, dyingP / 0.6) : 1)
      const f = flicker(timeSec, v.flickerPhase, wind, flickerAmp)
      const breath = reducedMotion ? 0 : 0.06 * Math.sin((timeSec / v.breathPeriod) * TAU + v.flickerPhase)

      // Smoke wisps while an expiring flame goes out.
      if (v.dying?.smoke && !reducedMotion && v.dying.emitted < 3 && dyingP >= 0.35 + 0.2 * v.dying.emitted) {
        this.effects.smoke(bx, flameY)
        v.dying.emitted++
      }

      // Spotlight: the selected candle swells and brightens, the rest dim.
      const isSel = this.selectedId === c.id
      const spot = isSel ? 1 + 0.35 * mix : 1 - 0.45 * mix
      const glowSize = SIZE.glow * s * (1 + breath + 0.5 * swell) * (isSel ? 1 + 0.2 * mix : 1)
      v.glow.position.set(bx, flameY - SIZE.flameH * s * 0.4)
      v.glow.width = glowSize
      v.glow.height = glowSize
      v.glow.alpha = Math.min(
        1,
        (lod === 'far' ? 0.85 : 0.75) * f.alpha * (1 - v.haze * 0.35) * spot * (1 + 0.35 * swell) * appear * glowFade,
      )

      if (v.reflection.visible) {
        const wobble = reducedMotion ? 0 : 0.18 * Math.sin(timeSec * 2.1 + v.flickerPhase)
        v.reflection.position.set(bx, by + SIZE.floatH * s * 0.3)
        v.reflection.width = SIZE.reflectW * s * (1 + wobble)
        v.reflection.height = SIZE.reflectH * s * (0.5 + 0.5 * v.heightCur)
        v.reflection.alpha = 0.45 * f.alpha * (1 - v.haze * 0.5) * appear * glowFade
      }

      if (lod === 'mid' || lod === 'near') {
        const baseAlpha = (1 - v.haze * 0.5) * bodyFade * Math.max(0.15, appear)
        v.float.position.set(bx, by)
        v.float.width = SIZE.floatW * s
        v.float.height = SIZE.floatH * s
        v.float.alpha = baseAlpha
        v.body.position.set(bx, by - floatLift)
        v.body.width = SIZE.bodyW * s
        v.body.height = bodyH
        v.body.alpha = baseAlpha
        if (lit) {
          v.flame.position.set(bx, flameY)
          v.flame.width = SIZE.flameW * s * appear * flameOut
          v.flame.height = SIZE.flameH * s * f.scaleY * appear * flameOut
          v.flame.skew.x = f.skewX
          v.flame.alpha = f.alpha
        }
      } else {
        // Far: the glow stands in for the candle; keep it where the flame would be.
        v.glow.position.set(bx, by - SIZE.bodyFull * s * 0.5 * v.heightCur - 4 * s)
      }
    }

    if (finished) this.views = this.views.filter((v) => this.byId.has(v.summary.id))
  }

  private attach(v: CandleView): void {
    this.views.push(v)
    this.byId.set(v.summary.id, v)
    this.layers.reflections.addChild(v.reflection)
    this.layers.bodies.addChild(v.float, v.body)
    this.layers.glows.addChild(v.glow, v.flame)
  }
}
