import { useSyncExternalStore } from 'react'
import { getLocale, subscribeLocale, type Locale } from '../i18n'

/** Re-renders the component when the language changes. */
export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, getLocale, getLocale)
}
