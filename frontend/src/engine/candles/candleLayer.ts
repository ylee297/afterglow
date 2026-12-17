import type { Container } from 'pixi.js'
import type { CandleSummary } from '../../types/candle'
import { flicker } from '../flame'
import type { HitPoint } from '../hit'
import { heightFraction, remainingMs } from '../lifetime'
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

export interface CandleLayers {
  reflections: Container
  bodies: Container
  glows: Container
}

/** Owns every candle's sprites: builds them, animates the visible ones, culls the rest. */
export class CandleLayer {
  private readonly layers: CandleLayers
  private readonly tex: BakedTextures
  private views: CandleView[] = []
  private selectedId: string | null = null
  /** 0..1, eased: how strongly the selection spotlight is applied. */
  private selectionMix = 0

  constructor(layers: CandleLayers, tex: BakedTextures) {
    this.layers = layers
    this.tex = tex
    layers.bodies.sortableChildren = true
  }

  get count(): number {
    return this.views.length
  }

  setCandles(list: CandleSummary[], nowMs: number): void {
    for (const v of this.views) v.destroy()
    this.views = list.map((c, i) => new CandleView(c, this.tex, i, nowMs))
    for (const v of this.views) {
      this.layers.reflections.addChild(v.reflection)
      this.layers.bodies.addChild(v.float, v.body)
      this.layers.glows.addChild(v.glow, v.flame)
    }
  }

  /** Resting positions of every candle (a point around the flame), for tap and hover tests. */
  getHitPoints(): HitPoint[] {
    return this.views.map((v) => ({
      id: v.summary.id,
      x: v.summary.x,
      y: v.summary.y - SIZE.bodyFull * v.scale * 0.6,
    }))
  }

  getPosition(id: string): { x: number; y: number } | null {
    const v = this.views.find((view) => view.summary.id === id)
    return v ? { x: v.summary.x, y: v.summary.y - SIZE.bodyFull * v.scale * 0.5 } : null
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

    for (const v of this.views) {
      const c = v.summary
      if (c.x < x0 || c.x > x1 || c.y < y0 || c.y > y1) {
        if (v.lod !== 'hidden') v.setLod('hidden')
        continue
      }

      const s = v.scale
      const fullPx = SIZE.bodyFull * s * camera.zoom
      const lod: Lod = fullPx < LOD_MID_PX ? 'far' : fullPx < LOD_NEAR_PX ? 'mid' : 'near'

      const remaining = remainingMs(c.expiresAt, nowMs)
      const lit = remaining > 0
      const reflect =
        (tier.reflections === 'all' ||
          (tier.reflections === 'nearMid' && lod !== 'far') ||
          (tier.reflections === 'near' && lod === 'near'))
      if (lod !== v.lod || v.glow.visible !== lit) v.setLod(lod, reflect, lit)
      else if (v.reflection.visible !== (reflect && lit)) v.setLod(lod, reflect, lit)

      // Ease the burn-down height toward its target.
      v.heightCur += (heightFraction(remaining) - v.heightCur) * ease

      // Gentle bob and drift on the water (bounded, so spacing is never lost).
      const bx = reducedMotion ? c.x : c.x + Math.sin((timeSec / v.driftPeriod) * TAU + v.driftPhase) * 6
      const by = reducedMotion ? c.y : c.y + Math.sin((timeSec / v.bobPeriod) * TAU + v.bobPhase) * 2.5

      const floatLift = SIZE.floatH * s * 0.35
      const bodyH = SIZE.bodyFull * s * v.heightCur
      const flameY = by - floatLift - bodyH + SIZE.flameH * s * 0.12
      const f = flicker(timeSec, v.flickerPhase, wind, lod === 'far' ? 0 : amp)
      const breath = reducedMotion ? 0 : 0.06 * Math.sin((timeSec / v.breathPeriod) * TAU + v.flickerPhase)

      // Glow: also the whole candle at far distance.
      // Spotlight: the selected candle swells and brightens, the rest dim.
      const spot = this.selectedId === c.id ? 1 + 0.35 * mix : 1 - 0.45 * mix
      const glowSize = SIZE.glow * s * (1 + breath) * (this.selectedId === c.id ? 1 + 0.2 * mix : 1)
      v.glow.position.set(bx, flameY - SIZE.flameH * s * 0.4)
      v.glow.width = glowSize
      v.glow.height = glowSize
      v.glow.alpha = Math.min(1, (lod === 'far' ? 0.85 : 0.75) * f.alpha * (1 - v.haze * 0.35) * spot)

      if (v.reflection.visible) {
        const wobble = reducedMotion ? 0 : 0.18 * Math.sin(timeSec * 2.1 + v.flickerPhase)
        v.reflection.position.set(bx, by + SIZE.floatH * s * 0.3)
        v.reflection.width = SIZE.reflectW * s * (1 + wobble)
        v.reflection.height = SIZE.reflectH * s * (0.5 + 0.5 * v.heightCur)
        v.reflection.alpha = 0.45 * f.alpha * (1 - v.haze * 0.5)
      }

      if (lod === 'mid' || lod === 'near') {
        v.float.position.set(bx, by)
        v.float.width = SIZE.floatW * s
        v.float.height = SIZE.floatH * s
        v.body.position.set(bx, by - floatLift)
        v.body.width = SIZE.bodyW * s
        v.body.height = bodyH
        if (lit) {
          v.flame.position.set(bx, flameY)
          v.flame.width = SIZE.flameW * s
          v.flame.height = SIZE.flameH * s * f.scaleY
          v.flame.skew.x = f.skewX
          v.flame.alpha = f.alpha
        }
      } else {
        // Far: the glow stands in for the candle; keep it where the flame would be.
        v.glow.position.set(bx, by - SIZE.bodyFull * s * 0.5 * v.heightCur - 4 * s)
      }
    }
  }
}
