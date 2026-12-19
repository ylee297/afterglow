import * as THREE from 'three'
import type { EngineEvents, EngineOptions, EngineStats, LakeEngine, ViewCentre } from '../engine/api'
import type { ServerClock } from '../engine/clock'
import { windAt } from '../engine/flame'
import { FrameStats } from '../engine/frameStats'
import { resolveSelection } from '../engine/hit'
import { dropExpired } from '../engine/lifetime'
import { TierGovernor } from '../engine/tierGovernor'
import { PALETTE, TIERS, type Tier } from '../engine/tokens'
import type { CandleSummary } from '../types/candle'
import { CandleMesh } from './candleMesh'
import { CandleInstances } from './instances'
import { Input3d } from './input3d'
import { OrbitCamera } from './orbitCamera'
import { pickOnScreen } from './picking'
import { createSceneParts, type SceneParts } from './scene'
import { DISTANCE, FOV_DEG, SCALE } from './tokens3d'

/** Longest simulated step; a tab coming back from the background must not jump. */
const MAX_DT_MS = 100
/** A candle is pickable within this many screen pixels (R-C-5). */
const PICK_RADIUS_PX = 22

/** The Three.js rendering engine. Same public API as the PixiJS `Engine`; never imports React. */
export class Engine3D implements LakeEngine {
  readonly clock: ServerClock
  readonly camera: ViewCentre
  readonly events: EngineEvents

  private readonly host: HTMLElement
  private readonly renderer: THREE.WebGLRenderer
  private readonly threeCamera: THREE.PerspectiveCamera
  private readonly orbit = new OrbitCamera()
  private readonly parts: SceneParts
  private readonly instances: CandleInstances
  private readonly mesh: CandleMesh
  private readonly input: Input3d
  private readonly resizeObserver: ResizeObserver
  private readonly governor: TierGovernor | null
  private readonly pickVec = new THREE.Vector3()
  private readonly stats = new FrameStats(240)
  private readonly updateStats = new FrameStats(240)
  private selectedId: string | null = null
  private reducedMotion: boolean
  private tier: Tier
  private timeSec = 0
  private lastTimeMs = -1
  private lastRenderMs = -Infinity
  private lastFrameMs = 0
  private destroyed = false
  private contextLost = false
  private width = 1
  private height = 1

  private constructor(host: HTMLElement, opts: EngineOptions) {
    this.host = host
    this.events = opts.events
    this.clock = opts.clock
    this.reducedMotion = opts.reducedMotion
    this.tier = opts.tier ?? 'high'
    this.governor = opts.autoTier === false ? null : new TierGovernor(this.tier)

    const settings = TIERS[this.tier]
    this.renderer = new THREE.WebGLRenderer({
      antialias: settings.antialias,
      powerPreference: 'high-performance',
    })
    this.renderer.setClearColor(new THREE.Color(PALETTE.zenith))
    const canvas = this.renderer.domElement
    canvas.setAttribute('aria-hidden', 'true')
    canvas.style.display = 'block'
    canvas.style.touchAction = 'none'
    host.appendChild(canvas)

    this.threeCamera = new THREE.PerspectiveCamera(FOV_DEG, 1, 0.5, 2500)
    this.parts = createSceneParts()
    // Room for 2048 candles up front so the arrays rarely have to grow.
    this.instances = new CandleInstances(2048, this.clock.now())
    this.mesh = new CandleMesh(this.instances)
    this.parts.scene.add(this.mesh.object)

    const orbit = this.orbit
    this.camera = {
      get x() {
        return orbit.target.x / SCALE
      },
      get y() {
        return orbit.target.z / SCALE
      },
      focusOn: (wx, wy, o = {}) => {
        const distance = o.zoom ? DISTANCE.start / o.zoom : orbit.distance
        const instant = o.instant || this.reducedMotion
        orbit.glideTo({ x: wx * SCALE, z: wy * SCALE }, distance, instant ? 0 : (o.durationMs ?? 800))
      },
    }

    this.input = new Input3d(host, this.orbit, {
      onTap: (sx, sy) => this.selectCandle(this.pickAt(sx, sy), { glide: true, notify: true }),
      onHover: (sx, sy) => this.input.setCursor(this.pickAt(sx, sy) ? 'pointer' : 'grab'),
      onEscape: () => this.selectCandle(null, { notify: true }),
    })

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(host)
    canvas.addEventListener('webglcontextlost', this.onContextLost)
    canvas.addEventListener('webglcontextrestored', this.onContextRestored)
    this.applyTier()
    this.resize()
    this.renderer.setAnimationLoop(this.tick)
  }

  static async create(host: HTMLElement, opts: EngineOptions): Promise<Engine3D> {
    // Fail early (the caller shows its "WebGL is not available" message) if WebGL2 is missing.
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('WebGL2 is not available')
    return new Engine3D(host, opts)
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement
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
    return this.renderer.getPixelRatio()
  }
  get candleCount(): number {
    return this.instances.count
  }
  get selected(): string | null {
    return this.selectedId
  }

  setCandles(list: CandleSummary[]): void {
    for (const c of this.instances.all()) this.instances.remove(c.id)
    const now = this.clock.now()
    for (const c of dropExpired(list, now)) this.instances.add(c, now)
    if (this.selectedId && !this.instances.get(this.selectedId)) this.selectCandle(null, { notify: true })
    this.syncSelection()
  }

  addCandle(c: CandleSummary, opts: { own?: boolean } = {}): void {
    if (!this.instances.add(c, this.clock.now())) return
    this.syncSelection()
    if (opts.own) this.camera.focusOn(c.x, c.y, { zoom: 1.2, durationMs: 900 })
  }

  updateCandle(
    id: string,
    patch: Partial<Pick<CandleSummary, 'expiresAt' | 'supportCount'>>,
    _cause: 'own' | 'other',
  ): void {
    const old = this.instances.get(id)
    if (!old) return
    this.instances.update({ ...old, ...patch })
  }

  removeCandle(id: string, _reason: 'expired' | 'deleted'): void {
    if (!this.instances.remove(id)) return
    if (id === this.selectedId) this.selectCandle(null, { notify: true })
    this.syncSelection()
  }

  selectCandle(id: string | null, opts: { glide?: boolean; notify?: boolean } = {}): void {
    const target = resolveSelection(id, (x) => this.instances.get(x) !== null)
    this.selectedId = target
    this.syncSelection()
    if (target && opts.glide) {
      const c = this.instances.get(target)
      if (c) {
        this.orbit.glideTo(
          { x: c.x * SCALE, z: c.y * SCALE },
          Math.min(this.orbit.distance, 45),
          this.reducedMotion ? 0 : 800,
        )
      }
    }
    if (opts.notify) this.events.onSelect(target)
  }

  zoomBy(factor: number): void {
    this.orbit.zoomBy(1 / factor)
  }

  panBy(dxScreen: number, dyScreen: number): void {
    this.orbit.panBy(dxScreen, dyScreen, this.height)
  }

  getCandle(id: string): CandleSummary | null {
    const c = this.instances.get(id)
    return c ? { ...c } : null
  }

  getAllCandles(): CandleSummary[] {
    return this.instances.all().map((c) => ({ ...c }))
  }

  getCandlePositions(): { x: number; y: number }[] {
    return this.instances.all().map((c) => ({ x: c.x, y: c.y }))
  }

  getStats(): EngineStats {
    return {
      fps: this.stats.fps(),
      p50: this.stats.p50(),
      p95: this.stats.p95(),
      updateP50: this.updateStats.p50(),
      updateP95: this.updateStats.p95(),
      candles: this.instances.count,
      tier: this.tier,
      resolution: this.renderer.getPixelRatio(),
    }
  }

  resetStats(): void {
    this.stats.reset()
    this.updateStats.reset()
  }

  setReducedMotion(on: boolean): void {
    this.reducedMotion = on
    if (on) this.orbit.settle()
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
    this.renderer.setAnimationLoop(null)
    this.input.destroy()
    this.resizeObserver.disconnect()
    const canvas = this.renderer.domElement
    canvas.removeEventListener('webglcontextlost', this.onContextLost)
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored)
    this.mesh.dispose()
    this.parts.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss() // free the GPU context now; browsers allow only a few
    canvas.remove()
  }

  private syncSelection(): void {
    this.mesh.setSelected(this.selectedId ? this.instances.indexOf(this.selectedId) : -1)
  }

  private applyTier(): void {
    const s = TIERS[this.tier]
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, s.resolutionCap))
    this.parts.water.setDetail(this.tier === 'low' ? 0 : 1)
    this.mesh.setStreaks(this.tier !== 'low')
    this.renderer.setSize(this.width, this.height, false)
  }

  private resize(): void {
    const w = Math.max(1, this.host.clientWidth)
    const h = Math.max(1, this.host.clientHeight)
    this.width = w
    this.height = h
    this.renderer.setSize(w, h, false)
    const style = this.renderer.domElement.style
    style.width = '100%'
    style.height = '100%'
    this.threeCamera.aspect = w / h
    this.threeCamera.updateProjectionMatrix()
  }

  /** The candle nearest to a screen point, measured in screen pixels against the whole candle. */
  private pickAt(sx: number, sy: number): string | null {
    const inst = this.instances
    if (inst.count === 0) return null
    this.threeCamera.updateMatrixWorld()
    const v = this.pickVec
    const i = pickOnScreen(
      inst.position,
      inst.heightFrac,
      inst.count,
      (x, y, z, out) => {
        v.set(x, y, z).project(this.threeCamera)
        if (v.z < -1 || v.z > 1) return false
        out.x = ((v.x + 1) / 2) * this.width
        out.y = ((1 - v.y) / 2) * this.height
        return true
      },
      sx,
      sy,
      PICK_RADIUS_PX,
    )
    return i < 0 ? null : inst.idAt(i)
  }

  private readonly tick = (timeMs: number): void => {
    if (this.destroyed || this.contextLost) return
    const elapsed = this.lastTimeMs < 0 ? 16.7 : timeMs - this.lastTimeMs
    const fpsCap = TIERS[this.tier].fpsCap
    if (fpsCap > 0 && timeMs - this.lastRenderMs < 1000 / fpsCap - 2) return
    this.lastTimeMs = timeMs
    this.lastRenderMs = timeMs
    this.lastFrameMs = elapsed
    this.stats.push(elapsed)
    const t0 = performance.now()
    const dt = Math.min(elapsed, MAX_DT_MS)
    this.timeSec += dt / 1000
    const now = this.clock.now()

    if (this.reducedMotion) this.orbit.settle()
    else this.orbit.update(dt)
    const p = this.orbit.position()
    this.threeCamera.position.set(p.x, p.y, p.z)
    this.threeCamera.lookAt(this.orbit.target.x, 0, this.orbit.target.z)

    // Candles whose time ran out go in the same frame, so none is ever drawn lit after expiry.
    const expired = this.instances.expiredIds(now)
    for (const id of expired) this.instances.remove(id)
    if (expired.length > 0) {
        for (const id of expired) this.events.onExpire(id)
      if (this.selectedId && expired.includes(this.selectedId)) this.selectCandle(null, { notify: true })
      this.syncSelection()
    }

    this.parts.update(this.timeSec, this.reducedMotion)
    this.mesh.sync(now, this.timeSec, windAt(this.timeSec), this.reducedMotion)
    this.updateStats.push(performance.now() - t0)
    this.renderer.render(this.parts.scene, this.threeCamera)

    // Judge real frame times once the first seconds (shader compiles, layout) are over.
    if (this.governor && this.timeSec > 2 && !document.hidden) {
      const next = this.governor.observe(elapsed, performance.now())
      if (next) this.setTier(next)
    }
  }

  private readonly onContextLost = (e: Event): void => {
    e.preventDefault() // lets the browser restore the context
    this.contextLost = true
    this.renderer.setAnimationLoop(null)
    this.events.onContextLost()
  }

  private readonly onContextRestored = (): void => {
    if (this.destroyed) return
    this.contextLost = false
    this.instances.dirty = true // GPU buffers are gone; upload everything again
    this.lastTimeMs = -1
    this.renderer.setAnimationLoop(this.tick)
    this.events.onContextRestored()
  }
}
