import { describe, expect, test } from 'vitest'
import { OrbitCamera } from './orbitCamera'
import {
  DISTANCE,
  ELEVATION_MAX_DEG,
  ELEVATION_MIN_DEG,
  LAKE_BOUNDS,
  ORBIT_MAX_RATE_RAD_PER_S,
} from './tokens3d'

const rad = (d: number) => (d * Math.PI) / 180
const finite = (p: { x: number; y: number; z: number }) =>
  Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)

describe('OrbitCamera limits', () => {
  test('elevation clamps at both limits, including infinite input', () => {
    const c = new OrbitCamera()
    c.rotateBy(0, 100)
    expect(c.elevation).toBeCloseTo(rad(ELEVATION_MAX_DEG), 9)
    c.rotateBy(0, -100)
    expect(c.elevation).toBeCloseTo(rad(ELEVATION_MIN_DEG), 9)
    c.rotateBy(0, Infinity)
    expect(c.elevation).toBeCloseTo(rad(ELEVATION_MAX_DEG), 9)
    c.rotateBy(0, -Infinity)
    expect(c.elevation).toBeCloseTo(rad(ELEVATION_MIN_DEG), 9)
  })

  test('NaN and non-finite azimuth input are ignored', () => {
    const c = new OrbitCamera()
    const before = { az: c.azimuth, el: c.elevation }
    c.rotateBy(NaN, NaN)
    c.rotateBy(Infinity, 0)
    expect(c.azimuth).toBe(before.az)
    expect(c.elevation).toBe(before.el)
  })

  test('distance clamps to the limits', () => {
    const c = new OrbitCamera()
    c.zoomBy(1e9)
    expect(c.distance).toBe(DISTANCE.max)
    c.zoomBy(1e-9)
    expect(c.distance).toBe(DISTANCE.min)
    c.zoomBy(NaN)
    expect(c.distance).toBe(DISTANCE.min)
  })

  test('target clamps inside the lake bounds', () => {
    const c = new OrbitCamera()
    c.panBy(-1e7, 0, 800)
    c.panBy(0, 1e7, 800)
    for (let i = 0; i < 4; i++) {
      c.panBy(1e7, -1e7, 800)
      c.rotateBy(Math.PI / 2, 0)
    }
    expect(c.target.x).toBeGreaterThanOrEqual(LAKE_BOUNDS.minX)
    expect(c.target.x).toBeLessThanOrEqual(LAKE_BOUNDS.maxX)
    expect(c.target.z).toBeGreaterThanOrEqual(LAKE_BOUNDS.minZ)
    expect(c.target.z).toBeLessThanOrEqual(LAKE_BOUNDS.maxZ)
  })

  test('the position is finite and above the water at both elevation limits and extreme distances', () => {
    for (const el of [-100, 100]) {
      for (const dist of [1e-9, 1e9]) {
        const c = new OrbitCamera()
        c.rotateBy(0, el)
        c.zoomBy(dist)
        const p = c.position()
        expect(finite(p)).toBe(true)
        expect(p.y).toBeGreaterThan(0)
      }
    }
  })
})

describe('OrbitCamera panning', () => {
  test('at azimuth 0 dragging right moves the target left and dragging down moves it forward (away)', () => {
    const c = new OrbitCamera()
    const x0 = c.target.x
    const z0 = c.target.z
    c.panBy(50, 0, 800)
    expect(c.target.x).toBeLessThan(x0)
    expect(c.target.z).toBeCloseTo(z0, 9)
    const x1 = c.target.x
    c.panBy(0, 50, 800)
    expect(c.target.x).toBeCloseTo(x1, 9)
    expect(c.target.z).toBeLessThan(z0)
  })

  test('at azimuth 90 degrees the same drags move along the other axes', () => {
    const c = new OrbitCamera()
    c.rotateBy(Math.PI / 2, 0)
    const x0 = c.target.x
    const z0 = c.target.z
    c.panBy(50, 0, 800)
    expect(c.target.z).toBeGreaterThan(z0)
    expect(c.target.x).toBeCloseTo(x0, 9)
  })

  test('panning moves further per pixel when zoomed out', () => {
    const near = new OrbitCamera()
    near.zoomBy(0.0001)
    const far = new OrbitCamera()
    far.zoomBy(10000)
    const n0 = near.target.x
    const f0 = far.target.x
    near.panBy(10, 0, 800)
    far.panBy(10, 0, 800)
    expect(Math.abs(far.target.x - f0)).toBeGreaterThan(Math.abs(near.target.x - n0))
  })
})

describe('OrbitCamera inertia and gliding', () => {
  test('flingRotate is capped at the maximum rate', () => {
    const c = new OrbitCamera()
    c.flingRotate(100, 0)
    const a0 = c.azimuth
    c.update(100)
    expect(Math.abs(c.azimuth - a0)).toBeLessThanOrEqual(ORBIT_MAX_RATE_RAD_PER_S * 0.1 + 1e-9)
    expect(Math.abs(c.azimuth - a0)).toBeGreaterThan(0)
  })

  test('rotation velocity dies out: after 2.5 seconds it is below 1% of the start', () => {
    const c = new OrbitCamera()
    c.flingRotate(2, 0)
    c.update(16)
    const first = Math.abs(c.azimuth)
    let before = c.azimuth
    for (let t = 0; t < 2500; t += 16) {
      before = c.azimuth
      c.update(16)
    }
    expect(Math.abs(c.azimuth - before)).toBeLessThan(first * 0.01)
  })

  test('a fling cannot push elevation past the limits', () => {
    const c = new OrbitCamera()
    c.flingRotate(0, 100)
    for (let i = 0; i < 200; i++) c.update(16)
    expect(c.elevation).toBeLessThanOrEqual(rad(ELEVATION_MAX_DEG) + 1e-9)
  })

  test('glideTo with zero duration jumps; with 600 ms it lands exactly after 600 ms', () => {
    const a = new OrbitCamera()
    a.glideTo({ x: 100, z: 50 }, 30, 0)
    expect(a.target).toEqual({ x: 100, z: 50 })
    expect(a.distance).toBe(30)

    const b = new OrbitCamera()
    b.glideTo({ x: 100, z: 50 }, 30, 600)
    b.update(300)
    expect(b.target.x).not.toBe(100)
    b.update(300)
    expect(b.target.x).toBe(100)
    expect(b.target.z).toBe(50)
    expect(b.distance).toBe(30)
  })

  test('glideTo clamps its target to the bounds and its distance to the limits', () => {
    const c = new OrbitCamera()
    c.glideTo({ x: 1e6, z: -1e6 }, 1e6, 0)
    expect(c.target.x).toBe(LAKE_BOUNDS.maxX)
    expect(c.target.z).toBe(LAKE_BOUNDS.minZ)
    expect(c.distance).toBe(DISTANCE.max)
  })

  test('user input cancels a glide in progress', () => {
    const c = new OrbitCamera()
    c.glideTo({ x: 300, z: 200 }, 20, 1000)
    c.update(100)
    c.panBy(1, 0, 800)
    const x = c.target.x
    c.update(1000)
    expect(c.target.x).toBeCloseTo(x, 9)
  })

  test('settle finishes a glide at once and stops any fling (reduced motion: no animation, no inertia)', () => {
    const c = new OrbitCamera()
    c.glideTo({ x: 300, z: 200 }, 20, 1000)
    c.update(100)
    c.settle()
    expect(c.target).toEqual({ x: 300, z: 200 })
    expect(c.distance).toBe(20)
    const f = new OrbitCamera()
    f.flingRotate(2, 1)
    f.settle()
    const az = f.azimuth
    f.update(500)
    expect(f.azimuth).toBe(az)
  })
})
