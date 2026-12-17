/** Estimates the server's wall clock so expiry is computed against server time. */
export class ServerClock {
  private offsetMs: number
  private readonly local: () => number

  constructor(offsetMs = 0, localNow: () => number = Date.now) {
    this.offsetMs = offsetMs
    this.local = localNow
  }

  now(): number {
    return this.local() + this.offsetMs
  }

  /** Record a server timestamp received at local time `receivedAtMs`. */
  sync(serverTimeMs: number, receivedAtMs: number): void {
    this.offsetMs = serverTimeMs - receivedAtMs
  }
}
