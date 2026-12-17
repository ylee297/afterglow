import { en, type MessageKey } from './en'
import { ko } from './ko'

export type Locale = 'en' | 'ko'
export type { MessageKey }
export const LOCALES: readonly Locale[] = ['en', 'ko']
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', ko: '한국어' }

const STORAGE_KEY = 'afterglow.locale'
const dictionaries: Record<Locale, Record<MessageKey, string>> = { en, ko }
const isLocale = (v: unknown): v is Locale => v === 'en' || v === 'ko'

/** Stored choice first, then the first supported browser language, else English. */
export function detectLocale(
  input: { stored?: string | null; languages?: readonly string[] } = {},
): Locale {
  const stored = input.stored ?? safeStorageGet()
  if (isLocale(stored)) return stored
  const languages = input.languages ?? (typeof navigator !== 'undefined' ? navigator.languages : [])
  for (const lang of languages) {
    const base = lang.toLowerCase().split('-')[0]
    if (isLocale(base)) return base
  }
  return 'en'
}

function safeStorageGet(): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
  } catch {
    return null
  }
}

let current: Locale = detectLocale()
const listeners = new Set<() => void>()

export function getLocale(): Locale {
  return current
}

export function setLocale(l: Locale): void {
  if (l === current) return
  current = l
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, l)
  } catch {
    /* storage may be blocked; the choice then lasts for this visit only */
  }
  if (typeof document !== 'undefined') document.documentElement.lang = l
  for (const fn of listeners) fn()
}

export function subscribeLocale(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Look up a message, falling back to English, and fill `{name}` placeholders. */
export function t(key: MessageKey, params?: Record<string, string | number>): string {
  const template = dictionaries[current][key] ?? en[key]
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`))
}

/** "23 hours", "2 days", "20 minutes", localized. Empty when no time is left. */
export function formatDuration(ms: number, locale: Locale): string {
  if (!Number.isFinite(ms) || ms <= 0) return ''
  const hours = ms / 3_600_000
  let value: number
  let unit: 'day' | 'hour' | 'minute'
  if (hours >= 48) {
    value = Math.round(hours / 24)
    unit = 'day'
  } else if (hours >= 1) {
    value = Math.round(hours)
    unit = 'hour'
  } else {
    value = Math.max(1, Math.round(ms / 60_000))
    unit = 'minute'
  }
  return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' }).format(value)
}
