import type { Camera } from './camera'
import { VelocityTracker, isTap } from './gestures'

export interface InputCallbacks {
  /** A tap or click at host-relative screen coordinates. */
  onTap(sx: number, sy: number): void
  /** Mouse moved with no buttons pressed. */
  onHover(sx: number, sy: number): void
  onEscape(): void
}

const KEY_PAN_PX = 120
const KEY_ZOOM = 1.25
const MIN_FLING_SPEED = 0.05

/**
 * Pointer, wheel and keyboard control for the camera. One code path for mouse and touch:
 * one pointer drags, two pointers pinch, a tiny movement is a tap.
 */
export class InputController {
  private readonly host: HTMLElement
  private readonly camera: Camera
  private readonly cb: InputCallbacks
  private readonly pointers = new Map<number, { x: number; y: number }>()
  private readonly tracker = new VelocityTracker()
  private startX = 0
  private startY = 0
  private moved = false
  /** True once a second finger joined: this gesture is never a tap or a fling. */
  private multi = false

  constructor(host: HTMLElement, camera: Camera, callbacks: InputCallbacks) {
    this.host = host
    this.camera = camera
    this.cb = callbacks
    host.style.touchAction = 'none'
    host.style.cursor = 'grab'
    host.addEventListener('pointerdown', this.onDown)
    host.addEventListener('pointermove', this.onMove)
    host.addEventListener('pointerup', this.onUp)
    host.addEventListener('pointercancel', this.onUp)
    host.addEventListener('wheel', this.onWheel, { passive: false })
    host.addEventListener('keydown', this.onKey)
  }

  destroy(): void {
    const h = this.host
    h.removeEventListener('pointerdown', this.onDown)
    h.removeEventListener('pointermove', this.onMove)
    h.removeEventListener('pointerup', this.onUp)
    h.removeEventListener('pointercancel', this.onUp)
    h.removeEventListener('wheel', this.onWheel)
    h.removeEventListener('keydown', this.onKey)
  }

  setCursor(cursor: 'grab' | 'pointer'): void {
    if (this.pointers.size === 0) this.host.style.cursor = cursor
  }

  private local(e: { clientX: number; clientY: number }): { x: number; y: number } {
    const r = this.host.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  private pinchState(): { dist: number; cx: number; cy: number } {
    const [a, b] = [...this.pointers.values()]
    return { dist: Math.hypot(b.x - a.x, b.y - a.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }
  }

  private readonly onDown = (e: PointerEvent): void => {
    this.host.setPointerCapture(e.pointerId)
    const p = this.local(e)
    this.pointers.set(e.pointerId, p)
    this.camera.fling(0, 0) // a touch stops any inertia or glide
    if (this.pointers.size === 1) {
      this.startX = p.x
      this.startY = p.y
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
      this.camera.panBy(p.x - prev.x, p.y - prev.y)
      this.tracker.add(p.x, p.y, e.timeStamp)
      if (!isTap(this.startX, this.startY, p.x, p.y)) this.moved = true
      this.pointers.set(e.pointerId, p)
    } else if (this.pointers.size === 2) {
      const before = this.pinchState()
      this.pointers.set(e.pointerId, p)
      const after = this.pinchState()
      this.camera.zoomAt(after.dist / before.dist, after.cx, after.cy)
      this.camera.panBy(after.cx - before.cx, after.cy - before.cy)
    } else {
      this.pointers.set(e.pointerId, p)
    }
  }

  private readonly onUp = (e: PointerEvent): void => {
    const p = this.local(e)
    if (!this.pointers.has(e.pointerId)) return
    const wasSingle = this.pointers.size === 1
    this.pointers.delete(e.pointerId)
    if (this.host.hasPointerCapture(e.pointerId)) this.host.releasePointerCapture(e.pointerId)

    if (this.pointers.size === 0) {
      this.host.style.cursor = 'grab'
      if (wasSingle && !this.multi) {
        if (!this.moved && e.type === 'pointerup') {
          this.cb.onTap(p.x, p.y)
        } else if (this.moved) {
          const { vx, vy } = this.tracker.velocity(e.timeStamp)
          if (Math.hypot(vx, vy) > MIN_FLING_SPEED) this.camera.fling(vx, vy)
        }
      }
    }
  }

  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault()
    const p = this.local(e)
    // Pinch gestures on trackpads arrive as ctrl+wheel with small deltas.
    const k = e.ctrlKey ? 0.01 : 0.0015
    this.camera.zoomAt(Math.exp(-e.deltaY * k), p.x, p.y)
  }

  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const r = this.host.getBoundingClientRect()
    const cx = r.width / 2
    const cy = r.height / 2
    switch (e.key) {
      case 'ArrowLeft':
        this.camera.panBy(KEY_PAN_PX, 0)
        break
      case 'ArrowRight':
        this.camera.panBy(-KEY_PAN_PX, 0)
        break
      case 'ArrowUp':
        this.camera.panBy(0, KEY_PAN_PX)
        break
      case 'ArrowDown':
        this.camera.panBy(0, -KEY_PAN_PX)
        break
      case '+':
      case '=':
        this.camera.zoomAt(KEY_ZOOM, cx, cy)
        break
      case '-':
      case '_':
        this.camera.zoomAt(1 / KEY_ZOOM, cx, cy)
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
