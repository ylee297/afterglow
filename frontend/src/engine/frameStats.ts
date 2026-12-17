/** Rolling frame-time statistics over the last `capacity` frames (milliseconds). */
export class FrameStats {
  private readonly buf: Float64Array
  private next = 0
  private filled = 0

  constructor(capacity = 240) {
    this.buf = new Float64Array(capacity)
  }

  get count(): number {
    return this.filled
  }

  push(frameMs: number): void {
    this.buf[this.next] = frameMs
    this.next = (this.next + 1) % this.buf.length
    if (this.filled < this.buf.length) this.filled++
  }

  p50(): number {
    return this.percentile(50)
  }

  p95(): number {
    return this.percentile(95)
  }

  /** Frames per second implied by the average frame time. */
  fps(): number {
    if (this.filled === 0) return 0
    let sum = 0
    for (let i = 0; i < this.filled; i++) sum += this.buf[i]
    return sum > 0 ? 1000 / (sum / this.filled) : 0
  }

  reset(): void {
    this.next = 0
    this.filled = 0
  }

  /** Nearest-rank percentile of the stored samples; 0 when empty. */
  private percentile(p: number): number {
    if (this.filled === 0) return 0
    const sorted = Array.from(this.buf.subarray(0, this.filled)).sort((a, b) => a - b)
    const rank = Math.max(1, Math.ceil((p / 100) * sorted.length))
    return sorted[rank - 1]
  }
}
