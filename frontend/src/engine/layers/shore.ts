import { Container, Graphics, Sprite } from 'pixi.js'
import { createRng } from '../../mock/rng'
import { HILLS, type BakedTextures } from '../textures'
import { PALETTE, WORLD } from '../tokens'

/**
 * Static shore: dark land around the lake with an irregular shoreline cut out of it,
 * reeds along the edge, and hills along the far shore.
 */
export class ShoreLayer {
  readonly container = new Container()

  constructor(tex: BakedTextures) {
    const { width: W, height: H } = WORLD
    const rng = createRng(101)

    // Irregular rounded-rectangle shoreline, inset 70..140 units from the lake bounds so every
    // candle (placed at least 150 units in) stays on the water.
    const phases = [rng() * 6.28, rng() * 6.28, rng() * 6.28]
    const shoreline: { x: number; y: number }[] = []
    const cx = W / 2
    const cy = H / 2
    const steps = 160
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2
      const cosA = Math.cos(a)
      const sinA = Math.sin(a)
      const inset =
        70 + 70 * (0.5 + 0.3 * Math.sin(a * 3 + phases[0]) + 0.15 * Math.sin(a * 7 + phases[1]) + 0.05 * Math.sin(a * 13 + phases[2]))
      const hw = W / 2 - inset
      const hh = H / 2 - inset
      // Superellipse-ish rounding: blend a rectangle toward a rounded one.
      const k = 4
      const rx = Math.sign(cosA) * Math.pow(Math.abs(cosA), 2 / k) * hw
      const ry = Math.sign(sinA) * Math.pow(Math.abs(sinA), 2 / k) * hh
      shoreline.push({ x: cx + rx, y: cy + ry })
    }

    const land = new Graphics()
    land.rect(-600, 0, W + 1200, H + 700).fill(PALETTE.shore)
    land.poly(shoreline.flatMap((p) => [p.x, p.y])).cut()
    this.container.addChild(land)

    // Reeds on the sides and the near (bottom) shore.
    const reeds = new Graphics()
    for (let i = 0; i < steps; i++) {
      const p = shoreline[i]
      if (p.y < H * 0.18) continue // the far shore has hills instead
      for (let n = 0; n < 2; n++) {
        if (rng() < 0.45) continue
        const x = p.x + (rng() - 0.5) * 30
        const y = p.y + (rng() - 0.3) * 12
        const h = 28 + rng() * 70
        const lean = (rng() - 0.5) * 16
        reeds.poly([x - 1.6, y, x + lean, y - h, x + 1.6, y]).fill(PALETTE.shore)
      }
    }
    this.container.addChild(reeds)

    const hills = new Sprite(tex.hills)
    hills.position.set(HILLS.x, HILLS.y)
    hills.scale.set(HILLS.scale)
    this.container.addChild(hills)
  }
}
