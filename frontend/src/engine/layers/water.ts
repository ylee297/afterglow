import { Container, Sprite, TilingSprite } from 'pixi.js'
import type { BakedTextures } from '../textures'
import { WORLD } from '../tokens'
import type { FrameContext } from './types'

const PAD = 300

/** The water surface: a gradient plus two slowly drifting additive ripple layers. */
export class WaterLayer {
  readonly container = new Container()
  private readonly rippleA: TilingSprite
  private readonly rippleB: TilingSprite

  constructor(tex: BakedTextures) {
    const w = WORLD.width + PAD * 2
    const h = WORLD.height + PAD

    const base = new Sprite(tex.water)
    base.position.set(-PAD, 0)
    base.width = w
    base.height = h

    this.rippleA = new TilingSprite({ texture: tex.ripple, width: w, height: h })
    this.rippleA.position.set(-PAD, 0)
    this.rippleA.tileScale.set(1.4, 0.6)
    this.rippleA.alpha = 0.05
    this.rippleA.blendMode = 'add'

    this.rippleB = new TilingSprite({ texture: tex.ripple, width: w, height: h })
    this.rippleB.position.set(-PAD, 0)
    this.rippleB.tileScale.set(2.2, 0.9)
    this.rippleB.alpha = 0.035
    this.rippleB.blendMode = 'add'

    this.container.addChild(base, this.rippleA, this.rippleB)
  }

  update(ctx: FrameContext): void {
    if (ctx.reducedMotion) return
    const k = (ctx.dtMs / 1000) * ctx.tier.waterMotion
    if (k === 0) return
    this.rippleA.tilePosition.x += 8 * k
    this.rippleB.tilePosition.x -= 5 * k
    this.rippleB.tilePosition.y += 1.5 * k
  }
}
