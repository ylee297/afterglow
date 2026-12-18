import { VelocityTracker } from '../engine/gestures'
import type { OrbitCamera } from './orbitCamera'

export type PointerGesture = 'tap' | 'rotate' | 'pan' | 'pinch'

/** Radians of rotation per pixel dragged. */
export const ROTATE_RAD_PER_PX = 0.006
const TAP_THRESHOLD_PX = 6
const KEY_ROTATE_RAD = 0.15
const KEY_PAN_PX = 120
const KEY_ZOOM = 1.25
const MIN_FLING_PX_PER_MS = 0.05

/**
 * What a pointer is doing. Two pointers always pinch; the right button or shift pans;
 * otherwise a drag past the tap threshold rotates and a smaller movement is still a tap.
 */
export function classifyPointerGesture(s: {
  button: number
  shiftKey: boolean
  pointerCount: number
  travelPx: number
}): PointerGesture {
  if (s.pointerCount >= 2) return 'pinch'
  if (s.button === 2 || s.shiftKey) return 'pan'
  return s.travelPx > TAP_THRESHOLD_PX ? 'rotate' : 'tap'
}

/** Dragging right turns the view with the finger; dragging down raises the camera. */
export function dragToRotation(dxPx: number, dyPx: number): { dAzimuth: number; dElevation: number } {
  return { dAzimuth: -dxPx * ROTATE_RAD_PER_PX, dElevation: dyPx * ROTATE_RAD_PER_PX }
}

export interface Input3dCallbacks {
  /** A tap or click at host-relative screen coordinates. */
  onTap(sx: number, sy: number): void
  /** Mouse moved with no buttons pressed. */
  onHover(sx: number, sy: number): void
  onEscape(): void
}

/**
 * Pointer, wheel and keyboard control of an `OrbitCamera`. Mouse: left drag rotates, right drag or
 * shift pans, wheel zooms. Touch: one finger rotates, two fingers pinch-zoom and pan.
 */
export class Input3d {
  private readonly host: HTMLElement
  private readonly orbit: OrbitCamera
  private readonly cb: Input3dCallbacks
  private readonly pointers = new Map<number, { x: number; y: number }>()
  private readonly tracker = new VelocityTracker()
  private startX = 0
  private startY = 0
  private button = 0
  private shift = false
  private moved = false
  /** True once a second pointer joined: this gesture is never a tap or a fling. */
  private multi = false

  constructor(host: HTMLElement, orbit: OrbitCamera, callbacks: Input3dCallbacks) {
    this.host = host
    this.orbit = orbit
    this.cb = callbacks
    host.style.touchAction = 'none'
    host.style.cursor = 'grab'
    host.addEventListener('pointerdown', this.onDown)
    host.addEventListener('pointermove', this.onMove)
    host.addEventListener('pointerup', this.onUp)
    host.addEventListener('pointercancel', this.onUp)
    host.addEventListener('lostpointercapture', this.onLost)
    host.addEventListener('wheel', this.onWheel, { passive: false })
    host.addEventListener('keydown', this.onKey)
    host.addEventListener('contextmenu', this.onContext)
  }

  destroy(): void {
    const h = this.host
    h.removeEventListener('pointerdown', this.onDown)
    h.removeEventListener('pointermove', this.onMove)
    h.removeEventListener('pointerup', this.onUp)
    h.removeEventListener('pointercancel', this.onUp)
    h.removeEventListener('lostpointercapture', this.onLost)
    h.removeEventListener('wheel', this.onWheel)
    h.removeEventListener('keydown', this.onKey)
    h.removeEventListener('contextmenu', this.onContext)
    this.pointers.clear()
  }

  setCursor(cursor: 'grab' | 'pointer'): void {
    if (this.pointers.size === 0) this.host.style.cursor = cursor
  }

  private height(): number {
    return this.host.clientHeight || 1
  }

  private local(e: { clientX: number; clientY: number }): { x: number; y: number } {
    const r = this.host.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  private pinchState(): { dist: number; cx: number; cy: number } {
    const [a, b] = [...this.pointers.values()]
    return { dist: Math.hypot(b.x - a.x, b.y - a.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }
  }

  private readonly onContext = (e: Event): void => e.preventDefault()

  private readonly onDown = (e: PointerEvent): void => {
    this.host.setPointerCapture(e.pointerId)
    const p = this.local(e)
    this.pointers.set(e.pointerId, p)
    this.orbit.rotateBy(0, 0) // a touch stops any inertia or glide
    if (this.pointers.size === 1) {
      this.startX = p.x
      this.startY = p.y
      this.button = e.button
      this.shift = e.shiftKey
      this.moved = false
      this.multi = false
      this.tracker.reset()
      this.tracker.add(p.x, p.y, e.timeStamp)
      this.host.style.cursor = 'grabbing'
    } else {
      this.multi = true
    }
  }

  private readonly onMove = (e: PointerEvent): void => {
    const p = this.local(e)
    const prev = this.pointers.get(e.pointerId)
    if (!prev) {
      if (e.pointerType === 'mouse') this.cb.onHover(p.x, p.y)
      return
    }
    if (this.pointers.size === 1) {
      const gesture = classifyPointerGesture({
        button: this.button,
        shiftKey: this.shift,
        pointerCount: 1,
        travelPx: Math.hypot(p.x - this.startX, p.y - this.startY),
      })
      if (gesture !== 'tap') this.moved = true
      if (gesture === 'rotate') {
        const r = dragToRotation(p.x - prev.x, p.y - prev.y)
        this.orbit.rotateBy(r.dAzimuth, r.dElevation)
        this.tracker.add(p.x, p.y, e.timeStamp)
      } else if (gesture === 'pan') {
        this.orbit.panBy(p.x - prev.x, p.y - prev.y, this.height())
      }
      this.pointers.set(e.pointerId, p)
    } else if (this.pointers.size === 2) {
      const before = this.pinchState()
      this.pointers.set(e.pointerId, p)
      const after = this.pinchState()
      this.orbit.zoomBy(before.dist / after.dist)
      this.orbit.panBy(after.cx - before.cx, after.cy - before.cy, this.height())
    } else {
      this.pointers.set(e.pointerId, p)
    }
  }

  private readonly onUp = (e: PointerEvent): void => {
    if (!this.pointers.has(e.pointerId)) return
    const p = this.local(e)
    const wasSingle = this.pointers.size === 1
    this.pointers.delete(e.pointerId)
    if (this.host.hasPointerCapture(e.pointerId)) this.host.releasePointerCapture(e.pointerId)
    this.finish(wasSingle, e.type === 'pointerup', p, e.timeStamp)
  }

  /** Capture lost without an up event (focus change, element removed): end the drag quietly. */
  private readonly onLost = (e: PointerEvent): void => {
    if (!this.pointers.has(e.pointerId)) return
    const wasSingle = this.pointers.size === 1
    this.pointers.delete(e.pointerId)
    this.finish(wasSingle, false, { x: 0, y: 0 }, e.timeStamp)
  }

  private finish(wasSingle: boolean, isUp: boolean, p: { x: number; y: number }, timeStamp: number): void {
    if (this.pointers.size !== 0) return
    this.host.style.cursor = 'grab'
    if (!wasSingle || this.multi) return
    if (!this.moved) {
      if (isUp) this.cb.onTap(p.x, p.y)
      return
    }
    if (classifyPointerGesture({ button: this.button, shiftKey: this.shift, pointerCount: 1, travelPx: Infinity }) !== 'rotate') return
    const { vx, vy } = this.tracker.velocity(timeStamp)
    if (Math.hypot(vx, vy) > MIN_FLING_PX_PER_MS) {
      const r = dragToRotation(vx * 1000, vy * 1000)
      this.orbit.flingRotate(r.dAzimuth, r.dElevation)
    }
  }

  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault()
    // Pinch gestures on trackpads arrive as ctrl+wheel with small deltas.
    const k = e.ctrlKey ? 0.01 : 0.0015
    this.orbit.zoomBy(Math.exp(e.deltaY * k))
  }

  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const pan = e.shiftKey
    const h = this.height()
    switch (e.key) {
      case 'ArrowLeft':
        if (pan) this.orbit.panBy(KEY_PAN_PX, 0, h)
        else this.orbit.rotateBy(-KEY_ROTATE_RAD, 0)
        break
      case 'ArrowRight':
        if (pan) this.orbit.panBy(-KEY_PAN_PX, 0, h)
        else this.orbit.rotateBy(KEY_ROTATE_RAD, 0)
        break
      case 'ArrowUp':
        if (pan) this.orbit.panBy(0, KEY_PAN_PX, h)
        else this.orbit.rotateBy(0, KEY_ROTATE_RAD)
        break
      case 'ArrowDown':
        if (pan) this.orbit.panBy(0, -KEY_PAN_PX, h)
        else this.orbit.rotateBy(0, -KEY_ROTATE_RAD)
        break
      case '+':
      case '=':
        this.orbit.zoomBy(1 / KEY_ZOOM)
        break
      case '-':
      case '_':
        this.orbit.zoomBy(KEY_ZOOM)
        break
      case 'Escape':
        this.cb.onEscape()
        return
      default:
        return
    }
    e.preventDefault()
  }
}
