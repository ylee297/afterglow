import { Application, Container, type Ticker } from 'pixi.js'
import { Camera } from './camera'
import type { ServerClock } from './clock'
import { CandleLayer } from './candles/candleLayer'
import { Effects } from './effects'
import { EffectBudget, RecentSet } from './effectBudget'
import type { CandleSummary } from '../types/candle'
import { windAt } from './flame'
import { FrameStats } from './frameStats'
import { hitRadiusWorld, nearestCandle, resolveSelection } from './hit'
import { InputController } from './input'
import { TierGovernor } from './tierGovernor'
import { FogLayer } from './layers/fog'
import { ShoreLayer } from './layers/shore'
import { SkyLayer } from './layers/sky'
import type { FrameContext } from './layers/types'
import { WaterLayer } from './layers/water'
import { bakeTextures, type BakedTextures } from './textures'
import { EMOTION_COLORS, PALETTE, TIERS, WORLD, ZOOM, type Tier } from './tokens'

export interface EngineEvents {
  onSelect(id: string | null): void
  onExpire(id: string): void
  onTierChange(tier: Tier): void
  onContextLost(): void
  onContextRestored(): void
}

export interface EngineOptions {
  events: EngineEvents
  clock: ServerClock
  reducedMotion: boolean
  tier?: Tier
  /** Step the tier down automatically when frames are slow (default true). */
  autoTier?: boolean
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
  private readonly effects: Effects
  private readonly igniteBudget = new EffectBudget(3)
  private readonly swellBudget = new EffectBudget(3)
  private readonly recentSupports = new RecentSet(1000)
  private readonly input: InputController
  private readonly governor: TierGovernor | null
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
    this.governor = opts.autoTier === false ? null : new TierGovernor(this.tier)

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

    this.effects = new Effects(
      { water: this.candleLayers.reflections, particles: this.candleLayers.particles },
      this.textures,
    )
    this.candles = new CandleLayer(this.candleLayers, this.textures, this.effects)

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
    app.canvas.addEventListener('webglcontextrestored', this.onContextRestored)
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

  /**
   * Add a candle. Own candles ignite slowly with a ripple and the camera glides to them;
   * other people's candles fade in. Effects are rate-limited, so a burst appears quietly.
   */
  addCandle(c: CandleSummary, opts: { own?: boolean } = {}): void {
    const own = !!opts.own
    const now = this.clock.now()
    const wallNow = performance.now()
    const showEffect = own || this.igniteBudget.tryTake('ignite', wallNow)
    const appearMs = !showEffect ? 1 : this.reducedMotion ? 600 : own ? 2500 : 1500
    this.candles.addCandle(c, now, appearMs)
    if (!own) return
    this.camera.focusOn(c.x, c.y - 30, {
      zoom: Math.max(this.camera.zoom, 1.2),
      durationMs: 900,
      instant: this.reducedMotion,
    })
    if (!this.reducedMotion) this.effects.ripple(c.x, c.y, 1.2, EMOTION_COLORS[c.emotion], 700)
  }

  /**
   * Apply new numbers (lifetime, support count) to a candle and play the swell. An own
   * support sends a mote of light from the bottom of the screen; someone else's only swells.
   */
  updateCandle(
    id: string,
    patch: Partial<Pick<CandleSummary, 'expiresAt' | 'supportCount'>>,
    cause: 'own' | 'other',
  ): void {
    if (!this.candles.updateCandle(id, patch)) return
    const wallNow = performance.now()
    if (this.recentSupports.hit(id, wallNow)) return // merge a rapid series into one swell
    if (cause === 'other' && !this.swellBudget.tryTake('swell', wallNow)) return
    const summary = this.candles.getSummary(id)
    const flame = this.candles.getFlamePosition(id)
    if (!summary || !flame) return
    const color = EMOTION_COLORS[summary.emotion]
    if (cause === 'own' && !this.reducedMotion) {
      const from = this.camera.screenToWorld(this.app.screen.width / 2, this.app.screen.height + 20)
      this.effects.mote(from, flame, color, 900, () => this.effects.ripple(summary.x, summary.y, 1, color))
      this.candles.swell(id, 900)
    } else {
      this.candles.swell(id, 0)
      if (!this.reducedMotion) this.effects.ripple(summary.x, summary.y, 0.9, color)
    }
  }

  /** Remove a candle with the matching animation: expiry gutters and smokes, deletion just goes out. */
  removeCandle(id: string, reason: 'expired' | 'deleted'): void {
    this.candles.beginRemoval(id, reason)
  }

  /** Select a candle (or clear with null). `notify` also fires `events.onSelect`. */
  selectCandle(id: string | null, opts: { glide?: boolean; notify?: boolean } = {}): void {
    const target = resolveSelection(id, (x) => this.candles.has(x))
    this.selectedId = target
    this.candles.setSelected(target)
    id = target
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

  /** A copy of a candle's current numbers, or null if it is not on the lake. */
  getCandle(id: string): CandleSummary | null {
    const c = this.candles.getSummary(id)
    return c ? { ...c } : null
  }

  /** Every candle currently on the lake (copies), for the accessible list. */
  getAllCandles(): CandleSummary[] {
    return this.candles.getAllSummaries()
  }

  /** Where candles rest now, for choosing a free spot for a new one. */
  getCandlePositions(): { x: number; y: number }[] {
    return this.candles.getRestingPositions()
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
    this.effects.destroy()
    this.resizeObserver.disconnect()
    this.app.canvas.removeEventListener('webglcontextlost', this.onContextLost)
    this.app.canvas.removeEventListener('webglcontextrestored', this.onContextRestored)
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
    this.effects.update(ctx)

    // Candles whose time ran out have already started going out (the layer does it on that frame).
    for (const id of this.candles.takeExpired()) this.events.onExpire(id)
    for (const gone of this.candles.takeRemoved()) {
      if (gone.id === this.selectedId) {
        this.selectCandle(null, { notify: true })
      }
    }
    this.updateStats.push(performance.now() - t0)

    // Judge real frame times once the first seconds (texture uploads, layout) are over.
    if (this.governor && this.timeSec > 2 && !document.hidden) {
      const next = this.governor.observe(ticker.elapsedMS, performance.now())
      if (next) this.setTier(next)
    }
  }

  private readonly onContextLost = (e: Event): void => {
    e.preventDefault() // lets the browser restore the context; Pixi recovers its resources
    this.events.onContextLost()
  }

  private readonly onContextRestored = (): void => {
    this.events.onContextRestored()
  }
}
