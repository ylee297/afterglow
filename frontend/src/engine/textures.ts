import { CanvasSource, Graphics, Rectangle, Texture, type Renderer } from 'pixi.js'
import { createRng } from '../mock/rng'
import { PALETTE, WORLD } from './tokens'

export interface BakedTextures {
  /** Vertical overlay: transparent at the top, violet haze at the horizon. */
  skyHaze: Texture
  /** Vertical water gradient, far (top) to near (bottom). */
  water: Texture
  /** Soft white radial disc, shared by glows, twinkles and motes. */
  glow: Texture
  /** Large, very soft white puff for fog. */
  puff: Texture
  /** Seamless tile of thin horizontal ripple streaks. */
  ripple: Texture
  /** Seamless tile of tiny stars. */
  starfield: Texture
  /** Two layered ridge lines with tree spikes; drawn at half resolution. */
  hills: Texture
  /** Edge darkening, stretched over the screen. */
  vignette: Texture
  /** Soft teardrop flame, point up. */
  flame: Texture
  /** Wax candle body; stretched vertically as the candle burns down. */
  body: Texture
  /** The small round float a candle sits on. */
  float: Texture
  /** Vertical streak of light for the water reflection; bright at the top. */
  reflection: Texture
  /** Thin flattened ring, for ripples on the water. */
  ring: Texture
}

/** Where the hills texture sits in the world, and its up-scale (it is baked at half size). */
export const HILLS = { x: -500, y: -780, scale: 2 } as const

function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

export function rgba(hex: string, a: number): string {
  const [r, g, b] = hexRgb(hex)
  return `rgba(${r},${g},${b},${a})`
}

function bake(renderer: Renderer, g: Graphics, frame?: Rectangle): Texture {
  const tex = renderer.generateTexture({ target: g, frame, resolution: 1 })
  g.destroy()
  return tex
}

/** Gradients come from a 2D canvas: CSS colors carry alpha reliably, unlike Graphics gradient stops. */
function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): Texture {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  draw(ctx)
  return new Texture({ source: new CanvasSource({ resource: canvas }) })
}

function verticalGradient(width: number, height: number, stops: [number, string][]): Texture {
  return canvasTexture(width, height, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, height)
    for (const [o, c] of stops) g.addColorStop(o, c)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, width, height)
  })
}

function radialGradient(size: number, stops: [number, string][], outerRadiusFraction = 0.5): Texture {
  return canvasTexture(size, size, (ctx) => {
    const c = size / 2
    const g = ctx.createRadialGradient(c, c, 0, c, c, size * outerRadiusFraction)
    for (const [o, col] of stops) g.addColorStop(o, col)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, size, size)
  })
}

export function bakeTextures(renderer: Renderer): BakedTextures {
  const skyHaze = verticalGradient(4, 512, [
    [0, rgba(PALETTE.zenith, 0)],
    [0.3, rgba(PALETTE.midnight, 0.25)],
    [0.7, rgba(PALETTE.duskViolet, 0.6)],
    [1, rgba('#2F2864', 0.9)],
  ])

  const water = verticalGradient(4, 512, [
    [0, '#18214A'],
    [0.12, '#111A3E'],
    [0.5, '#0B1230'],
    [1, '#070C22'],
  ])

  const glow = radialGradient(128, [
    [0, 'rgba(255,255,255,1)'],
    [0.22, 'rgba(255,255,255,0.55)'],
    [0.55, 'rgba(255,255,255,0.12)'],
    [1, 'rgba(255,255,255,0)'],
  ])

  const puff = radialGradient(256, [
    [0, 'rgba(255,255,255,0.6)'],
    [0.5, 'rgba(255,255,255,0.22)'],
    [1, 'rgba(255,255,255,0)'],
  ])

  const vignette = radialGradient(
    256,
    [
      [0, 'rgba(2,3,10,0)'],
      [0.5, 'rgba(2,3,10,0)'],
      [1, 'rgba(2,3,10,0.85)'],
    ],
    0.72,
  )

  // Ripples: thin horizontal streaks, duplicated across tile edges so the tile is seamless.
  const ripple = (() => {
    const size = 512
    const rng = createRng(11)
    const g = new Graphics()
    for (let i = 0; i < 70; i++) {
      const x = rng() * size
      const y = rng() * size
      const rw = 8 + rng() * rng() * 70
      const rh = 0.7 + rng() * 1.1
      const alpha = 0.1 + rng() * 0.35
      for (const dx of [-size, 0, size]) {
        for (const dy of [-size, 0, size]) {
          const px = x + dx
          const py = y + dy
          if (px + rw < 0 || px - rw > size || py + rh < 0 || py - rh > size) continue
          g.ellipse(px, py, rw, rh).fill({ color: hexNum(PALETTE.starlight), alpha })
        }
      }
    }
    return bake(renderer, g, new Rectangle(0, 0, size, size))
  })()

  const starfield = (() => {
    const size = 1024
    const rng = createRng(23)
    const g = new Graphics()
    for (let i = 0; i < 420; i++) {
      const x = rng() * size
      const y = rng() * size
      const r = 0.6 + rng() * rng() * 1.5
      const alpha = 0.35 + rng() * 0.6
      g.circle(x, y, r).fill({ color: hexNum(PALETTE.starlight), alpha })
    }
    return bake(renderer, g, new Rectangle(0, 0, size, size))
  })()

  const hills = (() => {
    const rng = createRng(37)
    const widthWorld = WORLD.width + 1000
    const w = widthWorld / HILLS.scale
    const h = 420
    const baseY = h - 30 // ridge bottoms overlap the water edge
    const g = new Graphics()

    const ridge = (amp: number, top: number, color: string, trees: boolean) => {
      const phases = [rng() * 6.28, rng() * 6.28, rng() * 6.28]
      const pts: number[] = [0, h]
      const edge: [number, number][] = []
      for (let x = 0; x <= w; x += 6) {
        const t = x / w
        let y =
          top +
          amp * (0.5 + 0.28 * Math.sin(t * 9 + phases[0]) + 0.16 * Math.sin(t * 23 + phases[1]) + 0.08 * Math.sin(t * 61 + phases[2]))
        // Lower the ridge toward the middle so the lake opens to the sky.
        y += 40 * Math.exp(-Math.pow((t - 0.5) / 0.22, 2))
        edge.push([x, y])
        pts.push(x, y)
      }
      pts.push(w, h)
      g.poly(pts).fill(color)
      if (trees) {
        for (let i = 0; i < 90; i++) {
          const [x, y] = edge[Math.floor(rng() * edge.length)]
          const th = 12 + rng() * 22
          const tw = 4 + rng() * 5
          g.poly([x - tw, y + 3, x, y - th, x + tw, y + 3]).fill(color)
        }
      }
    }

    ridge(55, baseY - 120, '#0B1233', false) // far ridge, slightly lighter
    ridge(36, baseY - 62, PALETTE.shore, true) // near ridge with tree spikes
    return bake(renderer, g, new Rectangle(0, 0, w, h))
  })()

  const flame = canvasTexture(40, 80, (ctx) => {
    ctx.shadowColor = 'rgba(255,170,70,0.9)'
    ctx.shadowBlur = 7
    ctx.beginPath()
    ctx.moveTo(20, 4)
    ctx.bezierCurveTo(31, 30, 35, 50, 20, 73)
    ctx.bezierCurveTo(5, 50, 9, 30, 20, 4)
    ctx.closePath()
    const g = ctx.createRadialGradient(20, 56, 1, 20, 50, 30)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.35, 'rgba(255,236,170,0.95)')
    g.addColorStop(0.75, 'rgba(255,170,70,0.7)')
    g.addColorStop(1, 'rgba(255,130,40,0.25)')
    ctx.fillStyle = g
    ctx.fill()
  })

  const body = canvasTexture(16, 64, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 16, 0)
    g.addColorStop(0, 'rgb(176,158,130)')
    g.addColorStop(0.35, 'rgb(255,246,228)')
    g.addColorStop(0.7, 'rgb(236,216,186)')
    g.addColorStop(1, 'rgb(150,132,108)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(1, 0, 14, 64, 3)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,250,236,0.9)'
    ctx.beginPath()
    ctx.ellipse(8, 2, 6, 2, 0, 0, Math.PI * 2)
    ctx.fill()
  })

  const float = canvasTexture(64, 24, (ctx) => {
    const g = ctx.createLinearGradient(0, 2, 0, 22)
    g.addColorStop(0, '#5a4330')
    g.addColorStop(1, '#241912')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(32, 12, 30, 9, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,220,170,0.28)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.ellipse(32, 11, 28, 7.5, 0, Math.PI * 1.05, Math.PI * 1.95)
    ctx.stroke()
  })

  const reflection = canvasTexture(16, 128, (ctx) => {
    const v = ctx.createLinearGradient(0, 0, 0, 128)
    v.addColorStop(0, 'rgba(255,255,255,0.95)')
    v.addColorStop(0.35, 'rgba(255,255,255,0.4)')
    v.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = v
    ctx.fillRect(0, 0, 16, 128)
    ctx.globalCompositeOperation = 'destination-in'
    const h = ctx.createLinearGradient(0, 0, 16, 0)
    h.addColorStop(0, 'rgba(0,0,0,0)')
    h.addColorStop(0.5, 'rgba(0,0,0,1)')
    h.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = h
    ctx.fillRect(0, 0, 16, 128)
  })

  const ring = canvasTexture(128, 48, (ctx) => {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.lineWidth = 2.5
    ctx.shadowColor = 'rgba(255,255,255,0.8)'
    ctx.shadowBlur = 4
    ctx.beginPath()
    ctx.ellipse(64, 24, 58, 18, 0, 0, Math.PI * 2)
    ctx.stroke()
  })

  return { skyHaze, water, glow, puff, ripple, starfield, hills, vignette, flame, body, float, reflection, ring }
}

export function hexNum(hex: string): number {
  return parseInt(hex.replace('#', ''), 16)
}
