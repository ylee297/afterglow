import { describe, expect, test } from 'vitest'
import { ServerClock } from './clock'

describe('ServerClock', () => {
  test('without sync it follows the local clock', () => {
    let local = 1_000_000
    const clock = new ServerClock(0, () => local)
    expect(clock.now()).toBe(1_000_000)
    local += 500
    expect(clock.now()).toBe(1_000_500)
  })
  test('sync applies the server offset and keeps ticking', () => {
    let local = 1_000_000
    const clock = new ServerClock(0, () => local)
    clock.sync(local + 90_000, local)
    expect(clock.now()).toBe(1_090_000)
    local += 5_000
    expect(clock.now()).toBe(1_095_000)
  })
  test('a client clock behind the server still sees the server time', () => {
    let local = 5_000
    const clock = new ServerClock(0, () => local)
    clock.sync(10_000_000, local)
    expect(clock.now()).toBe(10_000_000)
  })
})
