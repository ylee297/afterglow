import { Container, Sprite } from 'pixi.js'
import { createRng } from '../../mock/rng'
import type { BakedTextures } from '../textures'
import { hexNum } from '../textures'
import { PALETTE, WORLD } from '../tokens'
import type { FrameContext } from './types'

const PARALLAX = 1.2
const PUFFS = 18

/**
 * Foreground: large, faint fog puffs drifting sideways (denser near the horizon and the
 * shore) plus an edge vignette. Fog is drawn above the candles, so its alpha stays low.
 */
export class FogLayer {
  readonly container = new Container()
  private readonly fogRoot = new Container()
  private readonly vignette: Sprite
  private readonly puffs: { sprite: Sprite; speed: number }[] = []

  constructor(tex: BakedTextures) {
    const rng = createRng(77)
    for (let i = 0; i < PUFFS; i++) {
      const s = new Sprite(tex.puff)
      s.anchor.set(0.5)
      s.tint = hexNum(PALETTE.mist)
      const size = 700 + rng() * 900
      s.width = size
      s.height = size * (0.45 + rng() * 0.2)
      s.alpha = 0.05 + rng() * 0.07
      // Bias half of the puffs toward the horizon band.
      const y = i % 2 === 0 ? rng() * 320 : rng() * WORLD.height
      s.position.set(-300 + rng() * (WORLD.width + 600), y)
      this.fogRoot.addChild(s)
      this.puffs.push({ sprite: s, speed: (3 + rng() * 7) * (rng() < 0.5 ? -1 : 1) })
    }
    this.vignette = new Sprite(tex.vignette)
    this.container.addChild(this.fogRoot, this.vignette)
  }

  update(ctx: FrameContext): void {
    const { camera, screen } = ctx
    // Parallax: the fog moves a little faster than the water beneath it.
    const origin = camera.worldToScreen(0, 0)
    const cx = screen.width / 2
    const cy = screen.height / 2
    this.fogRoot.position.set(cx + (origin.x - cx) * PARALLAX, cy + (origin.y - cy) * PARALLAX)
    this.fogRoot.scale.set(camera.zoom)

    this.vignette.width = screen.width
    this.vignette.height = screen.height

    if (ctx.reducedMotion || !ctx.tier.fogMotion) return
    const dt = ctx.dtMs / 1000
    const min = -600
    const max = WORLD.width + 600
    for (const p of this.puffs) {
      p.sprite.x += p.speed * dt
      if (p.sprite.x > max) p.sprite.x = min
      else if (p.sprite.x < min) p.sprite.x = max
    }
  }
}
