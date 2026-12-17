import { Application, Container, type Ticker } from 'pixi.js'
import { Camera } from './camera'
import type { ServerClock } from './clock'
import { CandleLayer } from './candles/candleLayer'
import type { CandleSummary } from '../types/candle'
import { windAt } from './flame'
import { FrameStats } from './frameStats'
import { hitRadiusWorld, nearestCandle } from './hit'
import { InputController } from './input'
import { FogLayer } from './layers/fog'
import { ShoreLayer } from './layers/shore'
import { SkyLayer } from './layers/sky'
import type { FrameContext } from './layers/types'
import { WaterLayer } from './layers/water'
import { bakeTextures, type BakedTextures } from './textures'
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
  /** World-space layers that candles draw into, back to front. */
  readonly candleLayers: {
    reflections: Container
    bodies: Container
    glows: Container
    particles: Container
  }
  readonly textures: BakedTextures
  readonly clock: ServerClock
  readonly events: EngineEvents

  private readonly app: Application
  private readonly resizeObserver: ResizeObserver
  private readonly sky: SkyLayer
  private readonly water: WaterLayer
  private readonly shore: ShoreLayer
  private readonly fog: FogLayer
  private readonly candles: CandleLayer
  private readonly input: InputController
  private selectedId: string | null = null
  private reducedMotion: boolean
  private tier: Tier
  private timeSec = 0
  private readonly stats = new FrameStats(240)
  /** JS time spent in our own per-frame update (excludes Pixi's render pass). */
  private readonly updateStats = new FrameStats(240)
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
      marginTop: ZOOM.marginTop,
    })

    this.textures = bakeTextures(app.renderer)
    this.sky = new SkyLayer(this.textures)
    this.water = new WaterLayer(this.textures)
    this.shore = new ShoreLayer(this.textures)
    this.fog = new FogLayer(this.textures)

    // Blend modes are set on these layer containers (children inherit them) because blend
    // modes do not inherit across the render group boundary: the world root's own is ignored.
    this.candleLayers = {
      reflections: new Container({ label: 'reflections' }),
      bodies: new Container({ label: 'bodies' }),
      glows: new Container({ label: 'glows' }),
      particles: new Container({ label: 'particles' }),
    }
    this.candleLayers.reflections.blendMode = 'add'
    this.candleLayers.glows.blendMode = 'add'
    this.candleLayers.particles.blendMode = 'add'

    this.candles = new CandleLayer(this.candleLayers, this.textures)

    this.world = new Container({ isRenderGroup: true })
    this.world.addChild(
      this.water.container,
      this.shore.container,
      this.candleLayers.reflections,
      this.candleLayers.bodies,
      this.candleLayers.glows,
      this.candleLayers.particles,
    )
    app.stage.addChild(this.sky.container, this.world, this.fog.container)

    // Dev-only: `?hide=sky,water,shore,fog` hides layers, for isolating visual problems.
    if (import.meta.env.DEV) {
      const hide = new URLSearchParams(location.search).get('hide')?.split(',') ?? []
      const byName = {
        sky: this.sky.container,
        water: this.water.container,
        shore: this.shore.container,
        fog: this.fog.container,
      }
      for (const name of hide) if (name in byName) byName[name as keyof typeof byName].visible = false
    }

    this.input = new InputController(host, this.camera, {
      onTap: (sx, sy) => this.selectCandle(this.pickAt(sx, sy), { glide: true, notify: true }),
      onHover: (sx, sy) => this.input.setCursor(this.pickAt(sx, sy) ? 'pointer' : 'grab'),
      onEscape: () => this.selectCandle(null, { notify: true }),
    })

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

  setCandles(list: CandleSummary[]): void {
    this.candles.setCandles(list, this.clock.now())
  }

  /** Select a candle (or clear with null). `notify` also fires `events.onSelect`. */
  selectCandle(id: string | null, opts: { glide?: boolean; notify?: boolean } = {}): void {
    this.selectedId = id
    this.candles.setSelected(id)
    if (id) {
      const pos = this.candles.getPosition(id)
      if (pos && opts.glide) {
        this.camera.focusOn(pos.x, pos.y, {
          zoom: Math.max(this.camera.zoom, 1.4),
          durationMs: 800,
          instant: this.reducedMotion,
        })
      }
    }
    if (opts.notify) this.events.onSelect(id)
  }

  get selected(): string | null {
    return this.selectedId
  }

  zoomBy(factor: number): void {
    this.camera.zoomAt(factor, this.app.screen.width / 2, this.app.screen.height / 2)
  }

  panBy(dxScreen: number, dyScreen: number): void {
    this.camera.panBy(dxScreen, dyScreen)
  }

  private pickAt(sx: number, sy: number): string | null {
    const w = this.camera.screenToWorld(sx, sy)
    return nearestCandle(this.candles.getHitPoints(), w.x, w.y, hitRadiusWorld(this.camera.zoom))
  }

  get candleCount(): number {
    return this.candles.count
  }

  /** Frame-time statistics for the measurement overlay (real frame durations, uncapped). */
  getStats(): {
    fps: number
    p50: number
    p95: number
    updateP50: number
    updateP95: number
    candles: number
    tier: Tier
    resolution: number
  } {
    return {
      fps: this.stats.fps(),
      p50: this.stats.p50(),
      p95: this.stats.p95(),
      updateP50: this.updateStats.p50(),
      updateP95: this.updateStats.p95(),
      candles: this.candles.count,
      tier: this.tier,
      resolution: this.app.renderer.resolution,
    }
  }

  resetStats(): void {
    this.stats.reset()
    this.updateStats.reset()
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
    this.input.destroy()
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
    this.stats.push(ticker.elapsedMS)
    const t0 = performance.now()
    const dt = Math.min(ticker.deltaMS, MAX_DT_MS)
    this.timeSec += dt / 1000
    this.camera.update(dt)
    this.applyCamera()

    const ctx: FrameContext = {
      camera: this.camera,
      timeSec: this.timeSec,
      dtMs: dt,
      nowMs: this.clock.now(),
      wind: windAt(this.timeSec),
      reducedMotion: this.reducedMotion,
      tier: TIERS[this.tier],
      screen: { width: this.app.screen.width, height: this.app.screen.height },
    }
    this.sky.update(ctx)
    this.water.update(ctx)
    this.fog.update(ctx)
    this.candles.update(ctx)
    this.updateStats.push(performance.now() - t0)
  }

  private readonly onContextLost = (e: Event): void => {
    e.preventDefault()
    this.events.onContextLost()
  }
}
