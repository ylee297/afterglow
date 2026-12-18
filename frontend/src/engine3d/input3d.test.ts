import { describe, expect, test } from 'vitest'
import { classifyPointerGesture, dragToRotation, ROTATE_RAD_PER_PX } from './input3d'

const base = { button: 0, shiftKey: false, pointerCount: 1, travelPx: 0 }

describe('classifyPointerGesture', () => {
  test('a left drag over 6 px rotates; under it is still a tap', () => {
    expect(classifyPointerGesture({ ...base, travelPx: 7 })).toBe('rotate')
    expect(classifyPointerGesture({ ...base, travelPx: 6 })).toBe('tap')
    expect(classifyPointerGesture({ ...base, travelPx: 0 })).toBe('tap')
  })
  test('the right button pans', () => {
    expect(classifyPointerGesture({ ...base, button: 2, travelPx: 20 })).toBe('pan')
  })
  test('shift with the left button pans', () => {
    expect(classifyPointerGesture({ ...base, shiftKey: true, travelPx: 20 })).toBe('pan')
  })
  test('two pointers are a pinch, whatever else is true', () => {
    expect(classifyPointerGesture({ ...base, pointerCount: 2, travelPx: 0 })).toBe('pinch')
    expect(classifyPointerGesture({ ...base, button: 2, pointerCount: 2, travelPx: 50 })).toBe('pinch')
  })
  test('a one-finger drag that gains a second finger becomes a pinch', () => {
    expect(classifyPointerGesture({ ...base, pointerCount: 1, travelPx: 30 })).toBe('rotate')
    expect(classifyPointerGesture({ ...base, pointerCount: 2, travelPx: 30 })).toBe('pinch')
  })
})

describe('dragToRotation', () => {
  test('dragging right turns the view with the finger (azimuth falls); dragging down raises the camera', () => {
    const r = dragToRotation(100, 50)
    expect(r.dAzimuth).toBeCloseTo(-100 * ROTATE_RAD_PER_PX, 12)
    expect(r.dElevation).toBeCloseTo(50 * ROTATE_RAD_PER_PX, 12)
  })
  test('no movement means no rotation', () => {
    expect(dragToRotation(0, 0)).toEqual({ dAzimuth: -0, dElevation: 0 })
  })
})
