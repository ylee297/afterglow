import { describe, expect, test } from 'vitest'
import { Camera } from './camera'
import { WORLD, ZOOM } from './tokens'

function make(vw = 1920, vh = 1080) {
  return new Camera({
    world: WORLD,
    viewport: { width: vw, height: vh },
    minZoom: ZOOM.min,
    maxZoom: ZOOM.max,
    margin: ZOOM.margin,
  })
}

function settle(cam: Camera, ms: number) {
  for (let t = 0; t < ms; t += 16) cam.update(16)
}

describe('zoomAt', () => {
  test('keeps the world point under the cursor fixed', () => {
    for (const [sx, sy] of [[960, 540], [100, 80], [1800, 1000], [400, 900]]) {
      const cam = make()
      cam.focusOn(2000, 1200, { zoom: 1, instant: true })
      const before = cam.screenToWorld(sx, sy)
      cam.zoomAt(1.5, sx, sy)
      const after = cam.screenToWorld(sx, sy)
      expect(after.x).toBeCloseTo(before.x, 6)
      expect(after.y).toBeCloseTo(before.y, 6)
      expect(cam.zoom).toBeCloseTo(1.5, 6)
    }
  })

  test('clamps zoom to [effectiveMinZoom, max]', () => {
    const cam = make()
    cam.zoomAt(100, 960, 540)
    expect(cam.zoom).toBe(ZOOM.max)
    cam.zoomAt(0.0001, 960, 540)
    expect(cam.zoom).toBe(cam.effectiveMinZoom)
  })
})

describe('effectiveMinZoom', () => {
  test('is the configured minimum for a 1920x1080 viewport', () => {
    expect(make(1920, 1080).effectiveMinZoom).toBe(0.5)
  })
  test('rises so a large viewport never shows more than lake plus margins', () => {
    const cam = make(3000, 2000)
    // Height binds here: 2000 / (2400 + 2 * 200) = 0.714 (width alone would give 0.682).
    expect(cam.effectiveMinZoom).toBeCloseTo(2000 / (WORLD.height + 2 * ZOOM.margin), 6)
    expect(cam.effectiveMinZoom).toBeGreaterThan(ZOOM.min)
    expect(cam.zoom).toBeGreaterThanOrEqual(cam.effectiveMinZoom)
  })
})

describe('bounds', () => {
  test('panning far past any edge leaves the view at most one margin outside the lake', () => {
    for (const [dx, dy] of [[1e7, 1e7], [-1e7, -1e7], [1e7, -1e7], [-1e7, 1e7]]) {
      const cam = make()
      cam.focusOn(2000, 1200, { zoom: 1, instant: true })
      cam.panBy(dx, dy)
      const r = cam.visibleRect()
      expect(r.x).toBeGreaterThanOrEqual(-ZOOM.margin - 1e-6)
      expect(r.y).toBeGreaterThanOrEqual(-ZOOM.margin - 1e-6)
      expect(r.x + r.width).toBeLessThanOrEqual(WORLD.width + ZOOM.margin + 1e-6)
      expect(r.y + r.height).toBeLessThanOrEqual(WORLD.height + ZOOM.margin + 1e-6)
    }
  })
})

describe('marginTop', () => {
  function makeWithTop(marginTop: number) {
    return new Camera({
      world: WORLD,
      viewport: { width: 1280, height: 800 },
      minZoom: ZOOM.min,
      maxZoom: ZOOM.max,
      margin: ZOOM.margin,
      marginTop,
    })
  }
  test('lets the view reach further above the lake than the other sides', () => {
    const cam = makeWithTop(420)
    cam.focusOn(2000, 1200, { zoom: 1, instant: true })
    cam.panBy(0, 1e7)
    expect(cam.visibleRect().y).toBeCloseTo(-420, 6)
    cam.panBy(0, -1e7)
    expect(cam.visibleRect().y + cam.visibleRect().height).toBeCloseTo(WORLD.height + ZOOM.margin, 6)
  })
  test('counts toward the minimum zoom needed to fit the lake', () => {
    const cam = new Camera({
      world: WORLD,
      viewport: { width: 1280, height: 2000 },
      minZoom: 0.1,
      maxZoom: ZOOM.max,
      margin: ZOOM.margin,
      marginTop: 600,
    })
    expect(cam.effectiveMinZoom).toBeCloseTo(2000 / (WORLD.height + 600 + ZOOM.margin), 6)
  })
})

describe('inertia', () => {
  test('a fling comes to rest within 2s and stays inside bounds', () => {
    const cam = make()
    cam.focusOn(2000, 1200, { zoom: 1, instant: true })
    cam.fling(-1.0, 0.4)
    settle(cam, 2000)
    const x = cam.x
    const y = cam.y
    cam.update(16)
    expect(cam.x).toBe(x)
    expect(cam.y).toBe(y)
    const r = cam.visibleRect()
    expect(r.x).toBeGreaterThanOrEqual(-ZOOM.margin - 1e-6)
    expect(r.x + r.width).toBeLessThanOrEqual(WORLD.width + ZOOM.margin + 1e-6)
  })
  test('a fling to the right moves the camera left (content follows the finger)', () => {
    const cam = make()
    cam.focusOn(2000, 1200, { zoom: 1, instant: true })
    cam.fling(1.0, 0)
    settle(cam, 200)
    expect(cam.x).toBeLessThan(2000)
  })
})

describe('focusOn', () => {
  test('glides to the target in the given duration without overshoot', () => {
    const cam = make()
    cam.focusOn(1000, 800, { zoom: 2, instant: true })
    cam.focusOn(3000, 1500, { zoom: 1.2, durationMs: 800 })
    let prev = 0
    for (let t = 0; t < 800; t += 16) {
      cam.update(16)
      const progress = (cam.x - 1000) / 2000
      expect(progress).toBeLessThanOrEqual(1.02)
      expect(progress).toBeGreaterThanOrEqual(prev - 1e-9)
      prev = progress
    }
    cam.update(16)
    expect(cam.x).toBeCloseTo(3000, 3)
    expect(cam.y).toBeCloseTo(1500, 3)
    expect(cam.zoom).toBeCloseTo(1.2, 6)
  })
  test('instant jumps in one call', () => {
    const cam = make()
    cam.focusOn(3000, 1500, { zoom: 1.2, instant: true })
    expect(cam.x).toBe(3000)
    expect(cam.zoom).toBe(1.2)
  })
  test('user input cancels a glide in progress', () => {
    const cam = make()
    cam.focusOn(1000, 800, { zoom: 1, instant: true })
    cam.focusOn(3000, 1500, { durationMs: 800 })
    cam.update(200)
    cam.panBy(10, 0)
    const x = cam.x
    cam.update(200)
    expect(cam.x).toBe(x)
  })
})

describe('setViewport', () => {
  test('keeps the world point at the center', () => {
    const cam = make()
    cam.focusOn(2000, 1200, { zoom: 1, instant: true })
    cam.setViewport(1000, 700)
    expect(cam.x).toBeCloseTo(2000, 6)
    expect(cam.y).toBeCloseTo(1200, 6)
  })
})

describe('transforms', () => {
  test('worldToScreen inverts screenToWorld', () => {
    const cam = make()
    cam.focusOn(1500, 900, { zoom: 1.7, instant: true })
    const w = cam.screenToWorld(321, 654)
    const s = cam.worldToScreen(w.x, w.y)
    expect(s.x).toBeCloseTo(321, 6)
    expect(s.y).toBeCloseTo(654, 6)
  })
})
