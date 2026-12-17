import { Container, Sprite } from 'pixi.js'
import { createRng } from '../mock/rng'
import type { FrameContext } from './layers/types'
import type { BakedTextures } from './textures'
import { WORLD } from './tokens'

interface Fx {
  sprite: Sprite
  pool: Sprite[]
  age: number
  delay: number
  dur: number
  step(p: number, s: Sprite): void
  onStart?(): void
  onDone?(): void
  started: boolean
}

const MIN_CAP = 24
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3)

/**
 * Short-lived effects (ripples, motes, smoke) from pooled sprites, plus a few ambient
 * fireflies. All of it is additive light, and everything honours a hard cap.
 */
export class Effects {
  private readonly water: Container
  private readonly particles: Container
  private readonly tex: BakedTextures
  private readonly active: Fx[] = []
  private readonly ringPool: Sprite[] = []
  private readonly glowPool: Sprite[] = []
  private readonly puffPool: Sprite[] = []
  private fireflies: { sprite: Sprite; ax: number; ay: number; px: number; py: number; ph: number; blink: number }[] = []
  private cap = MIN_CAP

  constructor(layers: { water: Container; particles: Container }, tex: BakedTextures) {
    this.water = layers.water
    this.particles = layers.particles
    this.tex = tex
  }

  get activeCount(): number {
    return this.active.length
  }

  /** A ring spreading over the water. Returns false when the cap skipped it. */
  ripple(x: number, y: number, scale: number, tint: number, delayMs = 0): boolean {
    return this.spawn(this.ringPool, this.tex.ring, this.water, delayMs, 1700, (s) => {
      s.anchor.set(0.5)
      s.tint = tint
      s.position.set(x, y)
    }, (p, s) => {
      const e = easeOut(p)
      s.width = 260 * scale * (0.2 + 0.8 * e)
      s.height = 98 * scale * (0.2 + 0.8 * e)
      s.alpha = 0.7 * Math.pow(1 - p, 1.5)
    })
  }

  /** A small light travelling from `from` to `to` along a gentle arc. */
  mote(from: { x: number; y: number }, to: { x: number; y: number }, tint: number, durMs: number, onArrive?: () => void): boolean {
    const ok = this.spawn(this.glowPool, this.tex.glow, this.particles, 0, durMs, (s) => {
      s.anchor.set(0.5)
      s.tint = tint
      s.position.set(from.x, from.y)
    }, (p, s) => {
      const e = p * p * (3 - 2 * p)
      s.x = from.x + (to.x - from.x) * e
      s.y = from.y + (to.y - from.y) * e - Math.sin(Math.PI * p) * 70
      const size = 34 * (1 - 0.5 * p)
      s.width = size
      s.height = size
      s.alpha = 0.95
    })
    if (ok && onArrive) this.active[this.active.length - 1].onDone = onArrive
    return ok
  }

  /** One puff of smoke rising from a snuffed flame. */
  smoke(x: number, y: number): boolean {
    return this.spawn(this.puffPool, this.tex.puff, this.particles, 0, 2600, (s) => {
      s.anchor.set(0.5)
      s.tint = 0x8892b8
      s.position.set(x, y)
    }, (p, s) => {
      s.x = x + Math.sin(p * 5) * 6
      s.y = y - 70 * easeOut(p)
      const size = 14 + 40 * p
      s.width = size
      s.height = size
      s.alpha = 0.4 * (1 - p) * Math.min(1, p * 6)
    })
  }

  update(ctx: FrameContext): void {
    this.cap = Math.max(MIN_CAP, ctx.tier.particleCap)
    for (let i = this.active.length - 1; i >= 0; i--) {
      const fx = this.active[i]
      fx.age += ctx.dtMs
      if (fx.age < fx.delay) continue
      if (!fx.started) {
        fx.started = true
        fx.sprite.visible = true
        fx.onStart?.()
      }
      const p = Math.min(1, (fx.age - fx.delay) / fx.dur)
      fx.step(p, fx.sprite)
      if (p >= 1) {
        fx.sprite.visible = false
        fx.pool.push(fx.sprite)
        this.active.splice(i, 1)
        fx.onDone?.()
      }
    }
    this.updateFireflies(ctx)
  }

  destroy(): void {
    for (const fx of this.active) fx.sprite.destroy()
    for (const s of [...this.ringPool, ...this.glowPool, ...this.puffPool]) s.destroy()
    for (const f of this.fireflies) f.sprite.destroy()
    this.active.length = 0
    this.fireflies = []
  }

  private spawn(
    pool: Sprite[],
    texture: BakedTextures[keyof BakedTextures],
    parent: Container,
    delayMs: number,
    durMs: number,
    init: (s: Sprite) => void,
    step: (p: number, s: Sprite) => void,
  ): boolean {
    if (this.active.length >= this.cap) return false
    const sprite = pool.pop() ?? new Sprite(texture)
    if (!sprite.parent) parent.addChild(sprite)
    init(sprite)
    sprite.visible = delayMs <= 0
    this.active.push({ sprite, pool, age: 0, delay: delayMs, dur: durMs, step, started: delayMs <= 0 })
    return true
  }

  private updateFireflies(ctx: FrameContext): void {
    const want = ctx.reducedMotion ? 0 : Math.round((14 * ctx.tier.particleCap) / 400)
    if (this.fireflies.length !== want) this.rebuildFireflies(want)
    const t = ctx.timeSec
    for (const f of this.fireflies) {
      f.sprite.position.set(f.ax + Math.sin(t / f.px + f.ph) * 45, f.ay + Math.cos(t / f.py + f.ph * 1.3) * 26)
      f.sprite.alpha = 0.85 * Math.pow(Math.max(0, Math.sin(t / f.blink + f.ph)), 3)
    }
  }

  private rebuildFireflies(count: number): void {
    for (const f of this.fireflies) f.sprite.destroy()
    this.fireflies = []
    const rng = createRng(909)
    for (let i = 0; i < count; i++) {
      const sprite = new Sprite(this.tex.glow)
      sprite.anchor.set(0.5)
      sprite.tint = 0xe6ff9e
      const size = 9 + rng() * 7
      sprite.width = size
      sprite.height = size
      this.particles.addChild(sprite)
      // Along the near shore and the sides, where the dark land meets the water.
      const side = rng()
      const ax = side < 0.6 ? 200 + rng() * (WORLD.width - 400) : side < 0.8 ? 120 + rng() * 260 : WORLD.width - 380 + rng() * 260
      const ay = side < 0.6 ? WORLD.height - 230 + rng() * 90 : 300 + rng() * (WORLD.height - 700)
      this.fireflies.push({ sprite, ax, ay, px: 5 + rng() * 5, py: 6 + rng() * 6, ph: rng() * 6.28, blink: 1.4 + rng() * 1.6 })
    }
  }
}
