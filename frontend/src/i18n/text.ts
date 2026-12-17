/** Stories are limited to this many user-perceived characters (grapheme clusters). */
export const MAX_STORY_GRAPHEMES = 280

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

/** Counts characters the way a person does: an emoji family or "é" typed as e + accent is one. */
export function graphemeCount(s: string): number {
  let n = 0
  for (const _ of segmenter.segment(s)) n++
  return n
}

export type StoryCheck = { ok: true; text: string } | { ok: false; reason: 'empty' | 'tooLong' }

/** Trims, then checks a story against the length limit. The same rule must run on the server. */
export function validateStory(input: string): StoryCheck {
  const text = input.trim()
  if (text.length === 0) return { ok: false, reason: 'empty' }
  if (graphemeCount(text) > MAX_STORY_GRAPHEMES) return { ok: false, reason: 'tooLong' }
  return { ok: true, text }
}
