import {
  DISTANCE,
  ELEVATION_MAX_DEG,
  ELEVATION_MIN_DEG,
  FOV_DEG,
  INERTIA_MS,
  LAKE_BOUNDS,
  ORBIT_MAX_RATE_RAD_PER_S,
} from './tokens3d'

const EL_MIN = (ELEVATION_MIN_DEG * Math.PI) / 180
const EL_MAX = (ELEVATION_MAX_DEG * Math.PI) / 180
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

interface Glide {
  fromX: number
  fromZ: number
  fromD: number
  toX: number
  toZ: number
  toD: number
  durationMs: number
  elapsedMs: number
}

/**
 * Orbit camera state and maths, no Three.js. The camera looks at `target` (on the lake plane)
 * from `distance` away, at `elevation` above the water and `azimuth` around it.
 * At azimuth 0 the camera sits on the +z side looking toward -z.
 */
export class OrbitCamera {
  azimuth = 0
  elevation = (35 * Math.PI) / 180
  distance: number = DISTANCE.start
  readonly target = {
    x: (LAKE_BOUNDS.minX + LAKE_BOUNDS.maxX) / 2,
    z: (LAKE_BOUNDS.minZ + LAKE_BOUNDS.maxZ) / 2,
  }
  private vAz = 0
  private vEl = 0
  private glide: Glide | null = null

  rotateBy(dAzimuth: number, dElevation: number): void {
    this.glide = null
    this.vAz = 0
    this.vEl = 0
    if (Number.isFinite(dAzimuth)) this.azimuth += dAzimuth
    if (!Number.isNaN(dElevation)) this.elevation = clamp(this.elevation + dElevation, EL_MIN, EL_MAX)
  }

  zoomBy(factor: number): void {
    if (!Number.isFinite(factor) || factor <= 0) return
    this.glide = null
    this.distance = clamp(this.distance * factor, DISTANCE.min, DISTANCE.max)
  }

  /** Drag the scene with the finger: the ground follows the pointer. */
  panBy(dxScreen: number, dyScreen: number, viewportHeightPx: number): void {
    if (!Number.isFinite(dxScreen) || !Number.isFinite(dyScreen) || !(viewportHeightPx > 0)) return
    this.glide = null
    const perPx = (2 * this.distance * Math.tan((FOV_DEG * Math.PI) / 360)) / viewportHeightPx
    const s = Math.sin(this.azimuth)
    const c = Math.cos(this.azimuth)
    // right = (c, -s), forward = (-s, -c) on the XZ plane.
    this.target.x += (-c * dxScreen + -s * dyScreen) * perPx
    this.target.z += (s * dxScreen + -c * dyScreen) * perPx
    this.clampTarget()
  }

  /** Release velocity in radians per second; capped so the view never spins wildly. */
  flingRotate(vAzimuth: number, vElevation: number): void {
    const cap = (v: number) => (Number.isFinite(v) ? clamp(v, -ORBIT_MAX_RATE_RAD_PER_S, ORBIT_MAX_RATE_RAD_PER_S) : 0)
    this.vAz = cap(vAzimuth)
    this.vEl = cap(vElevation)
  }

  /** Move the target and distance over `durationMs` (0 jumps). Clamped to the limits. */
  glideTo(target: { x: number; z: number }, distance: number, durationMs: number): void {
    const toX = clamp(target.x, LAKE_BOUNDS.minX, LAKE_BOUNDS.maxX)
    const toZ = clamp(target.z, LAKE_BOUNDS.minZ, LAKE_BOUNDS.maxZ)
    const toD = clamp(distance, DISTANCE.min, DISTANCE.max)
    this.vAz = 0
    this.vEl = 0
    if (!(durationMs > 0)) {
      this.glide = null
      this.target.x = toX
      this.target.z = toZ
      this.distance = toD
      return
    }
    this.glide = {
      fromX: this.target.x,
      fromZ: this.target.z,
      fromD: this.distance,
      toX,
      toZ,
      toD,
      durationMs,
      elapsedMs: 0,
    }
  }

  /** Finish any glide now and drop all inertia (reduced motion: no animation, no drifting). */
  settle(): void {
    if (this.glide) {
      this.target.x = this.glide.toX
      this.target.z = this.glide.toZ
      this.distance = this.glide.toD
      this.glide = null
    }
    this.vAz = 0
    this.vEl = 0
  }

  update(dtMs: number): void {
    if (!(dtMs > 0)) return
    if (this.glide) {
      const g = this.glide
      g.elapsedMs = Math.min(g.durationMs, g.elapsedMs + dtMs)
      const t = g.elapsedMs / g.durationMs
      const e = t * t * (3 - 2 * t)
      if (t >= 1) {
        this.target.x = g.toX
        this.target.z = g.toZ
        this.distance = g.toD
        this.glide = null
      } else {
        this.target.x = g.fromX + (g.toX - g.fromX) * e
        this.target.z = g.fromZ + (g.toZ - g.fromZ) * e
        this.distance = g.fromD + (g.toD - g.fromD) * e
      }
    }
    if (this.vAz !== 0 || this.vEl !== 0) {
      const dt = dtMs / 1000
      this.azimuth += this.vAz * dt
      const next = this.elevation + this.vEl * dt
      this.elevation = clamp(next, EL_MIN, EL_MAX)
      if (next !== this.elevation) this.vEl = 0
      const k = Math.exp(-dtMs / INERTIA_MS)
      this.vAz *= k
      this.vEl *= k
      if (Math.abs(this.vAz) < 1e-4) this.vAz = 0
      if (Math.abs(this.vEl) < 1e-4) this.vEl = 0
    }
  }

  position(): { x: number; y: number; z: number } {
    const horizontal = this.distance * Math.cos(this.elevation)
    return {
      x: this.target.x + horizontal * Math.sin(this.azimuth),
      y: this.distance * Math.sin(this.elevation),
      z: this.target.z + horizontal * Math.cos(this.azimuth),
    }
  }

  private clampTarget(): void {
    this.target.x = clamp(this.target.x, LAKE_BOUNDS.minX, LAKE_BOUNDS.maxX)
    this.target.z = clamp(this.target.z, LAKE_BOUNDS.minZ, LAKE_BOUNDS.maxZ)
  }
}
