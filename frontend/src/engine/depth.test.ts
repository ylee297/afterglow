import { describe, expect, test } from 'vitest'
import { depthHaze, depthScale } from './depth'

describe('depth', () => {
  test('scale runs from 0.35 (far) to 1.0 (near)', () => {
    expect(depthScale(0, 2400)).toBeCloseTo(0.35, 6)
    expect(depthScale(2400, 2400)).toBeCloseTo(1.0, 6)
    expect(depthScale(1200, 2400)).toBeCloseTo(0.675, 6)
  })
  test('scale clamps outside the lake', () => {
    expect(depthScale(-500, 2400)).toBeCloseTo(0.35, 6)
    expect(depthScale(9000, 2400)).toBeCloseTo(1.0, 6)
  })
  test('haze runs from 0.65 (far) to 0 (near)', () => {
    expect(depthHaze(0, 2400)).toBeCloseTo(0.65, 6)
    expect(depthHaze(2400, 2400)).toBeCloseTo(0, 6)
  })
})
