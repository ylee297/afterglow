import { describe, expect, test } from 'vitest'
import { MAX_STORY_GRAPHEMES, graphemeCount, validateStory } from './text'

const FAMILY = '👨‍👩‍👧‍👦'

describe('graphemeCount', () => {
  test('counts what a person counts', () => {
    expect(graphemeCount(FAMILY)).toBe(1)
    expect(graphemeCount('한국어')).toBe(3)
    expect(graphemeCount('e\u0301')).toBe(1)
    expect(graphemeCount('a\r\nb')).toBe(3)
    expect(graphemeCount('')).toBe(0)
  })
})

describe('validateStory', () => {
  test('the limit is 280', () => {
    expect(MAX_STORY_GRAPHEMES).toBe(280)
  })
  test('accepts exactly 280 and rejects 281', () => {
    expect(validateStory('a'.repeat(280)).ok).toBe(true)
    expect(validateStory('a'.repeat(281))).toEqual({ ok: false, reason: 'tooLong' })
  })
  test('counts emoji clusters as one each', () => {
    expect(validateStory(FAMILY.repeat(280)).ok).toBe(true)
    expect(validateStory(FAMILY.repeat(281))).toEqual({ ok: false, reason: 'tooLong' })
  })
  test('rejects whitespace-only input as empty', () => {
    expect(validateStory('   \n  \t ')).toEqual({ ok: false, reason: 'empty' })
    expect(validateStory('')).toEqual({ ok: false, reason: 'empty' })
  })
  test('trims surrounding whitespace before counting and returning', () => {
    const r = validateStory('  hello \n')
    expect(r).toEqual({ ok: true, text: 'hello' })
    expect(validateStory(' ' + 'a'.repeat(280) + ' ').ok).toBe(true)
  })
  test('keeps line breaks inside the text', () => {
    expect(validateStory('one\ntwo')).toEqual({ ok: true, text: 'one\ntwo' })
  })
})
