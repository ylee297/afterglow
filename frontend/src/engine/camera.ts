export interface Size {
  width: number
  height: number
}
export interface Point {
  x: number
  y: number
}
export interface Rect extends Point, Size {}

export interface CameraOptions {
  world: Size
  viewport: Size
  minZoom: number
  maxZoom: number
  /** How far past the lake the view may reach, in world units. */
  margin: number
  /** Extra reach above the far shore, so the sky can fill part of the screen. Defaults to `margin`. */
  marginTop?: number
}

interface Tween {
  fromX: number
  fromY: number
  fromZoom: number
  toX: number
  toY: number
  toZoom: number
  elapsed: number
  duration: number
}

/** Inertia velocity decay time constant (ms). */
const INERTIA_TAU_MS = 450
/** Below this on-screen speed (px/ms) inertia stops. */
const REST_SPEED = 0.02

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/**
 * Pure camera math: no Pixi, no DOM. `x`/`y` is the world point at the screen center.
 * Dragging is expressed in screen pixels; velocity is stored in world units per ms.
 */
export class Camera {
  x: number
  y: number
  zoom: number

  private readonly world: Size
  private readonly minZoom: number
  private readonly maxZoom: number
  private readonly margin: number
  private readonly marginTop: number
  private vw: number
  private vh: number
  private vx = 0
  private vy = 0
  private tween: Tween | null = null

  constructor(opts: CameraOptions) {
    this.world = opts.world
    this.minZoom = opts.minZoom
    this.maxZoom = opts.maxZoom
    this.margin = opts.margin
    this.marginTop = opts.marginTop ?? opts.margin
    this.vw = opts.viewport.width
    this.vh = opts.viewport.height
    this.x = this.world.width / 2
    this.y = this.world.height / 2
    this.zoom = this.clampZoom(1)
    this.clampCenter()
  }

  get effectiveMinZoom(): number {
    return Math.max(
      this.minZoom,
      this.vw / (this.world.width + 2 * this.margin),
      this.vh / (this.world.height + this.marginTop + this.margin),
    )
  }

  setViewport(w: number, h: number): void {
    this.vw = w
    this.vh = h
    this.zoom = this.clampZoom(this.zoom)
    this.clampCenter()
  }

  panBy(dxScreen: number, dyScreen: number): void {
    this.cancelMotion()
    this.x -= dxScreen / this.zoom
    this.y -= dyScreen / this.zoom
    this.clampCenter()
  }

  zoomAt(factor: number, screenX: number, screenY: number): void {
    this.cancelMotion()
    const anchor = this.screenToWorld(screenX, screenY)
    this.zoom = this.clampZoom(this.zoom * factor)
    this.x = anchor.x - (screenX - this.vw / 2) / this.zoom
    this.y = anchor.y - (screenY - this.vh / 2) / this.zoom
    this.clampCenter()
  }

  /** Start inertia from a release velocity in screen px/ms (the finger's velocity). */
  fling(vxScreenPerMs: number, vyScreenPerMs: number): void {
    this.tween = null
    this.vx = -vxScreenPerMs / this.zoom
    this.vy = -vyScreenPerMs / this.zoom
  }

  focusOn(
    wx: number,
    wy: number,
    opts: { zoom?: number; durationMs?: number; instant?: boolean } = {},
  ): void {
    this.vx = 0
    this.vy = 0
    const toZoom = this.clampZoom(opts.zoom ?? this.zoom)
    const target = this.clampedCenter(wx, wy, toZoom)
    if (opts.instant) {
      this.tween = null
      this.zoom = toZoom
      this.x = target.x
      this.y = target.y
      return
    }
    this.tween = {
      fromX: this.x,
      fromY: this.y,
      fromZoom: this.zoom,
      toX: target.x,
      toY: target.y,
      toZoom,
      elapsed: 0,
      duration: Math.max(1, opts.durationMs ?? 800),
    }
  }

  update(dtMs: number): void {
    if (this.tween) {
      const t = this.tween
      t.elapsed = Math.min(t.duration, t.elapsed + dtMs)
      const e = easeInOutCubic(t.elapsed / t.duration)
      this.zoom = t.fromZoom + (t.toZoom - t.fromZoom) * e
      this.x = t.fromX + (t.toX - t.fromX) * e
      this.y = t.fromY + (t.toY - t.fromY) * e
      this.clampCenter()
      if (t.elapsed >= t.duration) this.tween = null
      return
    }
    if (this.vx === 0 && this.vy === 0) return
    this.x += this.vx * dtMs
    this.y += this.vy * dtMs
    const bx = this.x
    const by = this.y
    this.clampCenter()
    if (this.x !== bx) this.vx = 0
    if (this.y !== by) this.vy = 0
    const decay = Math.exp(-dtMs / INERTIA_TAU_MS)
    this.vx *= decay
    this.vy *= decay
    if (Math.hypot(this.vx, this.vy) * this.zoom < REST_SPEED) {
      this.vx = 0
      this.vy = 0
    }
  }

  screenToWorld(sx: number, sy: number): Point {
    return {
      x: this.x + (sx - this.vw / 2) / this.zoom,
      y: this.y + (sy - this.vh / 2) / this.zoom,
    }
  }

  worldToScreen(wx: number, wy: number): Point {
    return {
      x: (wx - this.x) * this.zoom + this.vw / 2,
      y: (wy - this.y) * this.zoom + this.vh / 2,
    }
  }

  visibleRect(): Rect {
    const width = this.vw / this.zoom
    const height = this.vh / this.zoom
    return { x: this.x - width / 2, y: this.y - height / 2, width, height }
  }

  isMoving(): boolean {
    return this.tween !== null || this.vx !== 0 || this.vy !== 0
  }

  private cancelMotion(): void {
    this.tween = null
    this.vx = 0
    this.vy = 0
  }

  private clampZoom(z: number): number {
    return Math.min(this.maxZoom, Math.max(this.effectiveMinZoom, z))
  }

  private clampedCenter(x: number, y: number, zoom: number): Point {
    const hw = this.vw / zoom / 2
    const hh = this.vh / zoom / 2
    return {
      x: Math.min(this.world.width + this.margin - hw, Math.max(-this.margin + hw, x)),
      y: Math.min(this.world.height + this.margin - hh, Math.max(-this.marginTop + hh, y)),
    }
  }

  private clampCenter(): void {
    const c = this.clampedCenter(this.x, this.y, this.zoom)
    this.x = c.x
    this.y = c.y
  }
}
