import { useEffect, useRef, useState, type RefObject } from 'react'
import type { EngineEvents, LakeEngine } from '../engine/api'
import { createEngine } from '../engine/createEngine'
import { ServerClock } from '../engine/clock'
import type { Tier } from '../engine/tokens'

export type EngineError = 'webgl' | 'context-lost' | null

interface Options {
  events: EngineEvents
  reducedMotion: boolean
  /** Starting quality tier and whether it may drop automatically. Read once, at creation. */
  tier?: Tier
  autoTier?: boolean
  /** Which engine to create. Read once, at creation. */
  kind?: 'pixi' | 'three'
}

/**
 * Creates the engine once for `hostRef`. Safe under React StrictMode: if the effect is
 * cleaned up before `Engine.create` resolves, the engine is destroyed as soon as it exists
 * and its canvas is never attached.
 */
export function useEngine(hostRef: RefObject<HTMLElement | null>, opts: Options) {
  const [engine, setEngine] = useState<LakeEngine | null>(null)
  const [error, setError] = useState<EngineError>(null)
  const eventsRef = useRef(opts.events)
  eventsRef.current = opts.events
  const reducedRef = useRef(opts.reducedMotion)
  reducedRef.current = opts.reducedMotion
  const [clock] = useState(() => new ServerClock())
  const initial = useRef({ tier: opts.tier, autoTier: opts.autoTier, kind: opts.kind ?? 'pixi' })

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let cancelled = false
    let created: LakeEngine | null = null

    const events: EngineEvents = {
      onSelect: (id) => eventsRef.current.onSelect(id),
      onExpire: (id) => eventsRef.current.onExpire(id),
      onTierChange: (t) => eventsRef.current.onTierChange(t),
      onContextLost: () => {
        setError('context-lost')
        eventsRef.current.onContextLost()
      },
      onContextRestored: () => {
        setError(null)
        eventsRef.current.onContextRestored()
      },
    }

    createEngine(initial.current.kind, host, {
      events,
      clock,
      reducedMotion: reducedRef.current,
      tier: initial.current.tier,
      autoTier: initial.current.autoTier,
    })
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
