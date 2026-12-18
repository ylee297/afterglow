import type { CandleSummary } from '../types/candle'
import { heightFraction, remainingMs } from '../engine/lifetime'
import { EMOTION_COLORS } from '../engine/tokens'
import { SCALE } from './tokens3d'

/** Stable pseudo-random phase in [0, 2π) from an id, so flicker and bob differ per candle. */
function phaseFor(id: string): number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) / 4294967296) * Math.PI * 2
}

/**
 * Candle data packed for the GPU, with no Three.js. Slot `i` of every array describes one candle.
 * Removing swaps the last candle into the freed slot, so slots stay dense. When the arrays grow they are
 * replaced (`arraysVersion` increases) and the renderer must re-create its attributes.
 */
export class CandleInstances {
  count = 0
  capacity: number
  arraysVersion = 0
  /** True when the arrays changed since the renderer last uploaded them. */
  dirty = false
  position: Float32Array
  phase: Float32Array
  heightFrac: Float32Array
  colour: Float32Array
  /** Seconds since `epochMs` at which the candle was added (drives the ignite animation). */
  birth: Float32Array
  private ids: string[] = []
  private records: CandleSummary[] = []
  private readonly index = new Map<string, number>()

  private readonly epochMs: number

  constructor(capacity: number, epochMs = 0) {
    this.epochMs = epochMs
    this.capacity = Math.max(1, capacity)
    this.position = new Float32Array(this.capacity * 3)
    this.phase = new Float32Array(this.capacity)
    this.heightFrac = new Float32Array(this.capacity)
    this.colour = new Float32Array(this.capacity * 3)
    this.birth = new Float32Array(this.capacity)
  }

  /** False if the id already exists or the candle has no time left. */
  add(c: CandleSummary, nowMs: number): boolean {
    if (this.index.has(c.id) || remainingMs(c.expiresAt, nowMs) <= 0) return false
    if (this.count === this.capacity) this.grow()
    const i = this.count++
    this.ids[i] = c.id
    this.records[i] = c
    this.index.set(c.id, i)
    this.write(i, c, nowMs)
    this.dirty = true
    return true
  }

  remove(id: string): boolean {
    const i = this.index.get(id)
    if (i === undefined) return false
    const last = this.count - 1
    if (i !== last) {
      this.copySlot(last, i)
      this.ids[i] = this.ids[last]
      this.records[i] = this.records[last]
      this.index.set(this.ids[i], i)
    }
    this.ids.length = last
    this.records.length = last
    this.index.delete(id)
    this.count = last
    this.dirty = true
    return true
  }

  /** Replace the record (support count, expiry). Call `refreshHeights` afterwards to update the height. */
  update(c: CandleSummary): void {
    const i = this.index.get(c.id)
    if (i === undefined) return
    this.records[i] = c
    this.dirty = true
  }

  /** Recompute every candle's height from its remaining life. Cheap; call about once a second. */
  refreshHeights(nowMs: number): void {
    for (let i = 0; i < this.count; i++) {
      this.heightFrac[i] = heightFraction(remainingMs(this.records[i].expiresAt, nowMs))
    }
    this.dirty = true
  }

  /** Ids of candles whose time has run out at `nowMs`. */
  expiredIds(nowMs: number): string[] {
    const out: string[] = []
    for (let i = 0; i < this.count; i++) {
      if (remainingMs(this.records[i].expiresAt, nowMs) <= 0) out.push(this.ids[i])
    }
    return out
  }

  indexOf(id: string): number {
    return this.index.get(id) ?? -1
  }

  get(id: string): CandleSummary | null {
    const i = this.index.get(id)
    return i === undefined ? null : this.records[i]
  }

  idAt(i: number): string {
    return this.ids[i]
  }

  all(): CandleSummary[] {
    return this.records.slice(0, this.count)
  }

  private write(i: number, c: CandleSummary, nowMs: number): void {
    this.position[i * 3] = c.x * SCALE
    this.position[i * 3 + 1] = 0
    this.position[i * 3 + 2] = c.y * SCALE
    this.phase[i] = phaseFor(c.id)
    this.heightFrac[i] = heightFraction(remainingMs(c.expiresAt, nowMs))
    const rgb = EMOTION_COLORS[c.emotion]
    this.colour[i * 3] = ((rgb >> 16) & 255) / 255
    this.colour[i * 3 + 1] = ((rgb >> 8) & 255) / 255
    this.colour[i * 3 + 2] = (rgb & 255) / 255
    this.birth[i] = (nowMs - this.epochMs) / 1000
  }

  private copySlot(from: number, to: number): void {
    for (let k = 0; k < 3; k++) {
      this.position[to * 3 + k] = this.position[from * 3 + k]
      this.colour[to * 3 + k] = this.colour[from * 3 + k]
    }
    this.phase[to] = this.phase[from]
    this.heightFrac[to] = this.heightFrac[from]
    this.birth[to] = this.birth[from]
  }

  private grow(): void {
    const cap = this.capacity * 2
    const bigger = (a: Float32Array, per: number) => {
      const n = new Float32Array(cap * per)
      n.set(a)
      return n
    }
    this.position = bigger(this.position, 3)
    this.colour = bigger(this.colour, 3)
    this.phase = bigger(this.phase, 1)
    this.heightFrac = bigger(this.heightFrac, 1)
    this.birth = bigger(this.birth, 1)
    this.capacity = cap
    this.arraysVersion++
  }
}
