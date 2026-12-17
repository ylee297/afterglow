import { Application, Container, type Ticker } from 'pixi.js'
import { Camera } from './camera'
import type { ServerClock } from './clock'
import { PALETTE, TIERS, WORLD, ZOOM, type Tier } from './tokens'

export interface EngineEvents {
  onSelect(id: string | null): void
  onExpire(id: string): void
  onTierChange(tier: Tier): void
  onContextLost(): void
}

export interface EngineOptions {
  events: EngineEvents
  clock: ServerClock
  reducedMotion: boolean
  tier?: Tier
}

/** Longest simulated step; a tab coming back from the background must not jump. */
const MAX_DT_MS = 100

/**
 * The rendering engine. It owns the canvas, camera and scene; React only talks to it
 * through this API and the callbacks in `EngineEvents`. It never imports React.
 */
export class Engine {
  readonly camera: Camera
  readonly world: Container
  readonly clock: ServerClock
  readonly events: EngineEvents

  private readonly app: Application
  private readonly resizeObserver: ResizeObserver
  private reducedMotion: boolean
  private tier: Tier
  private destroyed = false
  /** Real (uncapped) duration of the last frame, for measurement. */
  private lastFrameMs = 0

  private constructor(app: Application, host: HTMLElement, opts: EngineOptions) {
    this.app = app
    this.events = opts.events
    this.clock = opts.clock
    this.reducedMotion = opts.reducedMotion
    this.tier = opts.tier ?? 'high'

    this.camera = new Camera({
      world: WORLD,
      viewport: { width: app.screen.width, height: app.screen.height },
      minZoom: ZOOM.min,
      maxZoom: ZOOM.max,
      margin: ZOOM.margin,
    })

    this.world = new Container({ isRenderGroup: true })
    app.stage.addChild(this.world)

    app.renderer.on('resize', (w: number, h: number) => this.camera.setViewport(w, h))
    this.resizeObserver = new ResizeObserver(() => app.queueResize())
    this.resizeObserver.observe(host)

    app.canvas.addEventListener('webglcontextlost', this.onContextLost)
    app.ticker.add(this.tick)
    this.applyTier()
    this.applyCamera()
  }

  static async create(host: HTMLElement, opts: EngineOptions): Promise<Engine> {
    const tier = opts.tier ?? 'high'
    const settings = TIERS[tier]
    const app = new Application()
    // WebGL only: one well-tested path for M1 (WebGPU is not needed for this scene).
    await app.init({
      resizeTo: host,
      preference: 'webgl',
      background: PALETTE.zenith,
      antialias: settings.antialias,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, settings.resolutionCap),
    })
    app.canvas.setAttribute('aria-hidden', 'true')
    app.canvas.style.display = 'block'
    app.canvas.style.touchAction = 'none'
    host.appendChild(app.canvas)
    return new Engine(app, host, opts)
  }

  get canvas(): HTMLCanvasElement {
    return this.app.canvas
  }

  get currentTier(): Tier {
    return this.tier
  }

  get isReducedMotion(): boolean {
    return this.reducedMotion
  }

  get lastFrameDurationMs(): number {
    return this.lastFrameMs
  }

  get resolution(): number {
    return this.app.renderer.resolution
  }

  setReducedMotion(on: boolean): void {
    this.reducedMotion = on
  }

  setTier(t: Tier): void {
    if (t === this.tier) return
    this.tier = t
    this.applyTier()
    this.events.onTierChange(t)
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.resizeObserver.disconnect()
    this.app.canvas.removeEventListener('webglcontextlost', this.onContextLost)
    this.app.ticker.remove(this.tick)
    this.app.destroy(
      { removeView: true, releaseGlobalResources: true },
      { children: true, texture: true, textureSource: true },
    )
  }

  private applyTier(): void {
    const s = TIERS[this.tier]
    this.app.ticker.maxFPS = s.fpsCap
    const res = Math.min(window.devicePixelRatio || 1, s.resolutionCap)
    if (this.app.renderer.resolution !== res) {
      this.app.renderer.resize(this.app.screen.width, this.app.screen.height, res)
    }
  }

  private applyCamera(): void {
    const origin = this.camera.worldToScreen(0, 0)
    this.world.position.set(origin.x, origin.y)
    this.world.scale.set(this.camera.zoom)
  }

  private readonly tick = (ticker: Ticker): void => {
    this.lastFrameMs = ticker.elapsedMS
    const dt = Math.min(ticker.deltaMS, MAX_DT_MS)
    this.camera.update(dt)
    this.applyCamera()
  }

  private readonly onContextLost = (e: Event): void => {
    e.preventDefault()
    this.events.onContextLost()
  }
}
