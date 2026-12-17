import { describe, expect, test } from 'vitest'
import { compositeOver, contrastRatio } from './contrast'
import cssSource from '../styles/global.css?raw'
import { ERROR_TEXT, META_TEXT, PALETTE } from './tokens'

describe('contrastRatio', () => {
  test('black on white is 21', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5)
  })
  test('is symmetric', () => {
    expect(contrastRatio('#123456', '#fedcba')).toBeCloseTo(contrastRatio('#fedcba', '#123456'), 8)
  })
})

describe('compositeOver', () => {
  test('alpha 1 returns the foreground, alpha 0 the background', () => {
    expect(compositeOver('#ff0000', 1, '#0000ff').toLowerCase()).toBe('#ff0000')
    expect(compositeOver('#ff0000', 0, '#0000ff').toLowerCase()).toBe('#0000ff')
  })
})

describe('text over the panel scrim', () => {
  // Worst case: the scrim (Zenith at 80%) lies over the brightest scene color.
  const scrimOverBrightest = compositeOver(PALETTE.zenith, 0.8, PALETTE.candlelight)
  test('body text (Starlight) passes AA', () => {
    expect(contrastRatio(PALETTE.starlight, scrimOverBrightest)).toBeGreaterThanOrEqual(4.5)
  })
  test('meta text passes AA', () => {
    expect(contrastRatio(META_TEXT, scrimOverBrightest)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('text over a full-screen sheet', () => {
  // Sheets use the scrim at 92% over whatever the lake shows; the brightest is Candlelight.
  const sheet = compositeOver(PALETTE.zenith, 0.92, PALETTE.candlelight)
  test.each([
    ['body text', PALETTE.starlight],
    ['meta text', META_TEXT],
    ['accent (candlelight)', PALETTE.candlelight],
    ['error text', ERROR_TEXT],
  ])('%s passes AA', (_name, color) => {
    expect(contrastRatio(color, sheet)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('global.css stays in step with the tokens', () => {
  const css = cssSource.toLowerCase()
  test.each([
    ['--starlight', PALETTE.starlight],
    ['--meta', META_TEXT],
    ['--candlelight', PALETTE.candlelight],
    ['--zenith', PALETTE.zenith],
  ])('%s matches its token', (name, hex) => {
    expect(css).toContain(`${name}: ${hex.toLowerCase()}`)
  })
  test('the error color is the token', () => {
    expect(css).toContain(`color: ${ERROR_TEXT.toLowerCase()}`)
  })
})
