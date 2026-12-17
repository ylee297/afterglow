import { describe, expect, test } from 'vitest'
import { graphemeCount, MAX_STORY_GRAPHEMES } from '../i18n/text'
import { STORIES, getStory } from './stories'

describe('mock stories', () => {
  for (const locale of ['en', 'ko'] as const) {
    test(`${locale}: at least 24, all non-empty and within the limit`, () => {
      expect(STORIES[locale].length).toBeGreaterThanOrEqual(24)
      for (const s of STORIES[locale]) {
        expect(s.trim().length).toBeGreaterThan(0)
        expect(graphemeCount(s)).toBeLessThanOrEqual(MAX_STORY_GRAPHEMES)
      }
    })
  }
  test('both languages have the same number of stories', () => {
    expect(STORIES.en.length).toBe(STORIES.ko.length)
  })
  test('getStory is deterministic per id and differs across ids', () => {
    expect(getStory('c1-5', 'en')).toBe(getStory('c1-5', 'en'))
    const set = new Set(Array.from({ length: 30 }, (_, i) => getStory(`c1-${i}`, 'en')))
    expect(set.size).toBeGreaterThan(10)
  })
  test('the same candle maps to the same story index in both languages', () => {
    const i = STORIES.en.indexOf(getStory('c1-9', 'en'))
    expect(STORIES.ko[i]).toBe(getStory('c1-9', 'ko'))
  })
})
