import { describe, expect, test } from 'vitest'
import { parseParams } from './params'

describe('parseParams', () => {
  test('engine=3d selects the three engine; anything else keeps pixi', () => {
    expect(parseParams('?engine=3d').engine).toBe('three')
    for (const other of ['', 'pixi', 'x', '3D', '2d']) {
      expect(parseParams(`?engine=${other}`).engine).toBe('pixi')
    }
    expect(parseParams('').engine).toBe('pixi')
  })
  test('defaults to 100 candles with no overlay', () => {
    expect(parseParams('')).toEqual({ count: 100, perf: false, sim: true, tier: null, auto: true, cam: null, engine: 'pixi' })
  })
  test('reads count and perf', () => {
    expect(parseParams('?count=500&perf=1')).toEqual({ count: 500, perf: true, sim: true, tier: null, auto: true, cam: null, engine: 'pixi' })
  })
  test('accepts the full range up to 2000', () => {
    expect(parseParams('?count=1').count).toBe(1)
    expect(parseParams('?count=2000').count).toBe(2000)
  })
  test('falls back to 100 for junk, zero, negatives and too-large values', () => {
    for (const bad of ['abc', '0', '-5', '2001', '1e9', '12.5', '']) {
      expect(parseParams(`?count=${bad}`).count).toBe(100)
    }
  })
  test('the simulator is on unless sim=0', () => {
    expect(parseParams('?sim=0').sim).toBe(false)
    expect(parseParams('?sim=1').sim).toBe(true)
    expect(parseParams('?sim=false').sim).toBe(true)
  })
  test('tier forces a quality tier; anything else is ignored', () => {
    expect(parseParams('?tier=low').tier).toBe('low')
    expect(parseParams('?tier=medium').tier).toBe('medium')
    expect(parseParams('?tier=high').tier).toBe('high')
    expect(parseParams('?tier=ultra').tier).toBeNull()
  })
  test('cam places the camera as x,y,zoom', () => {
    expect(parseParams('?cam=2000,1200,0.5').cam).toEqual({ x: 2000, y: 1200, zoom: 0.5 })
    expect(parseParams('?cam=-50,10.5,3').cam).toEqual({ x: -50, y: 10.5, zoom: 3 })
  })
  test('a malformed cam is ignored', () => {
    for (const bad of ['', '1,2', '1,2,3,4', 'a,b,c', '1,2,0', '1,2,-1', '1,,3']) {
      expect(parseParams(`?cam=${bad}`).cam).toBeNull()
    }
  })
  test('auto=0 turns the automatic tier drop off', () => {
    expect(parseParams('?auto=0').auto).toBe(false)
    expect(parseParams('?auto=1').auto).toBe(true)
  })
  test('perf is only on for "1"', () => {
    expect(parseParams('?perf=0').perf).toBe(false)
    expect(parseParams('?perf=true').perf).toBe(false)
  })
})
