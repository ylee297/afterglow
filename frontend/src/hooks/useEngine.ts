import { useEffect, useRef, useState, type RefObject } from 'react'
import { Engine, type EngineEvents } from '../engine/engine'
import { ServerClock } from '../engine/clock'

export type EngineError = 'webgl' | 'context-lost' | null

interface Options {
  events: EngineEvents
  reducedMotion: boolean
}

/**
 * Creates the engine once for `hostRef`. Safe under React StrictMode: if the effect is
 * cleaned up before `Engine.create` resolves, the engine is destroyed as soon as it exists
 * and its canvas is never attached.
 */
export function useEngine(hostRef: RefObject<HTMLElement | null>, opts: Options) {
  const [engine, setEngine] = useState<Engine | null>(null)
  const [error, setError] = useState<EngineError>(null)
  const eventsRef = useRef(opts.events)
  eventsRef.current = opts.events
  const reducedRef = useRef(opts.reducedMotion)
  reducedRef.current = opts.reducedMotion
  const [clock] = useState(() => new ServerClock())

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let cancelled = false
    let created: Engine | null = null

    const events: EngineEvents = {
      onSelect: (id) => eventsRef.current.onSelect(id),
      onExpire: (id) => eventsRef.current.onExpire(id),
      onTierChange: (t) => eventsRef.current.onTierChange(t),
      onContextLost: () => {
        setError('context-lost')
        eventsRef.current.onContextLost()
      },
    }

    Engine.create(host, { events, clock, reducedMotion: reducedRef.current })
      .then((e) => {
        if (cancelled) {
          e.destroy()
          return
        }
        created = e
        setEngine(e)
      })
      .catch(() => {
        if (!cancelled) setError('webgl')
      })

    return () => {
      cancelled = true
      created?.destroy()
      created = null
      setEngine(null)
    }
  }, [hostRef, clock])

  useEffect(() => {
    engine?.setReducedMotion(opts.reducedMotion)
  }, [engine, opts.reducedMotion])

  return { engine, error, clock }
}
