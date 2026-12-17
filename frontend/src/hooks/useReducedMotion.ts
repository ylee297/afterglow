import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'
const KEY = 'afterglow.calm'

function subscribe(fn: () => void): () => void {
  const mq = window.matchMedia(QUERY)
  mq.addEventListener('change', fn)
  return () => mq.removeEventListener('change', fn)
}

function readCalm(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

/** Reduced motion = the OS preference OR the visitor's own "calm mode" switch. */
export function useReducedMotion(): { reduced: boolean; calm: boolean; setCalm: (on: boolean) => void } {
  const os = useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false)
  const [calm, setCalmState] = useState(readCalm)
  const reduced = os || calm

  useEffect(() => {
    document.documentElement.dataset.calm = reduced ? 'true' : 'false'
  }, [reduced])

  const setCalm = useCallback((on: boolean) => {
    setCalmState(on)
    try {
      localStorage.setItem(KEY, on ? '1' : '0')
    } catch {
      /* the choice then lasts for this visit only */
    }
  }, [])

  return { reduced, calm, setCalm }
}
