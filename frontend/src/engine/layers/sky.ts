import { Container, Sprite, TilingSprite } from 'pixi.js'
import { createRng } from '../../mock/rng'
import type { BakedTextures } from '../textures'
import { hexNum } from '../textures'
import { PALETTE } from '../tokens'
import type { FrameContext } from './types'

const PARALLAX = 0.15
const TWINKLE_COUNT = 60

/**
 * Backdrop: a starfield that moves slowly against the camera, a few twinkling stars, and a
 * haze gradient pinned to the horizon (world y = 0) so stars fade toward the water.
 */
export class SkyLayer {
  readonly container = new Container()
  private readonly stars: TilingSprite
  private readonly twinkleRoot = new Container()
  private readonly twinkles: { sprite: Sprite; base: number; period: number; phase: number }[] = []
  private readonly haze: Sprite

  constructor(tex: BakedTextures) {
    this.stars = new TilingSprite({ texture: tex.starfield, width: 1, height: 1 })
    this.container.addChild(this.stars, this.twinkleRoot)

    const rng = createRng(5)
    for (let i = 0; i < TWINKLE_COUNT; i++) {
      const s = new Sprite(tex.glow)
      s.anchor.set(0.5)
      s.tint = hexNum(PALETTE.starlight)
      s.blendMode = 'add'
      const size = 5 + rng() * 9
      s.width = size
      s.height = size
      s.position.set(rng() * 2600 - 400, rng() * 1500 - 200)
      this.twinkles.push({ sprite: s, base: 0.5 + rng() * 0.5, period: 3 + rng() * 5, phase: rng() * Math.PI * 2 })
      this.twinkleRoot.addChild(s)
    }

    this.haze = new Sprite(tex.skyHaze)
    this.haze.anchor.set(0, 1)
    this.container.addChild(this.haze)
  }

  update(ctx: FrameContext): void {
    const { camera, screen } = ctx
    this.stars.width = screen.width
    this.stars.height = screen.height
    const ox = -camera.x * PARALLAX
    const oy = -camera.y * PARALLAX
    this.stars.tilePosition.set(ox, oy)
    this.twinkleRoot.position.set(ox, oy)

    // Horizon haze: bottom edge slightly below the horizon, scaling with zoom.
    const horizon = camera.worldToScreen(0, 40).y
    this.haze.position.set(0, horizon)
    this.haze.width = screen.width
    this.haze.height = Math.max(200, 1500 * camera.zoom)

    for (const t of this.twinkles) {
      t.sprite.alpha = ctx.reducedMotion
        ? t.base * 0.8
        : t.base * (0.55 + 0.45 * Math.sin((ctx.timeSec / t.period) * Math.PI * 2 + t.phase))
    }
  }
}
