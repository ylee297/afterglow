import { describe, expect, test } from 'vitest'
import { en } from './en'
import { ko } from './ko'
import { detectLocale, formatDuration, t, setLocale } from './index'

const H = 3_600_000

describe('formatDuration', () => {
  test('english', () => {
    expect(formatDuration(23 * H, 'en')).toBe('23 hours')
    expect(formatDuration(49 * H, 'en')).toBe('2 days')
    expect(formatDuration(20 * 60_000, 'en')).toBe('20 minutes')
    expect(formatDuration(20_000, 'en')).toBe('1 minute')
    expect(formatDuration(1 * H, 'en')).toBe('1 hour')
  })
  test('empty for no time left', () => {
    expect(formatDuration(0, 'en')).toBe('')
    expect(formatDuration(-5, 'en')).toBe('')
    expect(formatDuration(Number.NaN, 'en')).toBe('')
  })
  test('korean uses korean units', () => {
    expect(formatDuration(23 * H, 'ko')).toContain('시간')
    expect(formatDuration(49 * H, 'ko')).toContain('일')
  })
})

describe('detectLocale', () => {
  test('a stored choice wins', () => {
    expect(detectLocale({ stored: 'ko', languages: ['en-US'] })).toBe('ko')
  })
  test('ignores an invalid stored value', () => {
    expect(detectLocale({ stored: 'xx', languages: ['ko-KR'] })).toBe('ko')
  })
  test('uses the first supported browser language', () => {
    expect(detectLocale({ stored: null, languages: ['fr-FR', 'ko-KR', 'en'] })).toBe('ko')
  })
  test('falls back to english', () => {
    expect(detectLocale({ stored: null, languages: ['fr', 'de'] })).toBe('en')
    expect(detectLocale({ stored: null, languages: [] })).toBe('en')
  })
})

describe('dictionaries', () => {
  test('korean has exactly the same keys as english', () => {
    expect(Object.keys(ko).sort()).toEqual(Object.keys(en).sort())
  })
  test('placeholders match between languages', () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',')
    for (const k of Object.keys(en) as (keyof typeof en)[]) expect(ph(ko[k])).toBe(ph(en[k]))
  })
})

describe('t', () => {
  test('substitutes params and follows the locale', () => {
    setLocale('en')
    expect(t('form.counter', { count: 12 })).toBe('12/280')
    setLocale('ko')
    expect(t('light.button')).toBe(ko['light.button'])
    setLocale('en')
  })
  test('falls back to english for a missing key', () => {
    setLocale('ko')
    const missing = 'form.counter' as keyof typeof en
    const saved = ko[missing]
    delete (ko as Record<string, string>)[missing]
    expect(t(missing, { count: 3 })).toBe('3/280')
    ;(ko as Record<string, string>)[missing] = saved
    setLocale('en')
  })
})
