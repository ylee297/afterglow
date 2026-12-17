import { useEffect, useMemo, useRef } from 'react'
import { useEngine } from './hooks/useEngine'
import type { EngineEvents } from './engine/engine'
import { generateCandles } from './mock/candles'
import { parseParams } from './perf/params'
import { PerfOverlay } from './components/PerfOverlay'

export default function App() {
  const hostRef = useRef<HTMLDivElement>(null)
  const params = useMemo(() => parseParams(location.search), [])
  const events = useMemo<EngineEvents>(
    () => ({
      onSelect: () => {},
      onExpire: () => {},
      onTierChange: () => {},
      onContextLost: () => {},
    }),
    [],
  )
  const { engine, error } = useEngine(hostRef, { events, reducedMotion: false })

  useEffect(() => {
    if (!engine) return
    engine.setCandles(generateCandles(params.count, 1, engine.clock.now()))
    engine.resetStats()
  }, [engine, params.count])

  // Dev-only: expose the engine for scripted checks.
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __engine?: unknown }).__engine = engine
  }, [engine])

  // Dev-only: `?cam=x,y,zoom` places the camera, which makes visual checks repeatable.
  useEffect(() => {
    if (!engine || !import.meta.env.DEV) return
    const cam = new URLSearchParams(location.search).get('cam')
    if (!cam) return
    const [x, y, zoom] = cam.split(',').map(Number)
    engine.camera.focusOn(x, y, { zoom, instant: true })
  }, [engine])

  return (
    <>
      <div ref={hostRef} className="lake" tabIndex={0} role="application" aria-label="Candle lake" />
      {params.perf && <PerfOverlay engine={engine} />}
      {error && (
        <p className="fatal" role="alert">
          {error === 'webgl'
            ? 'Afterglow needs WebGL to show the lake. Please try another browser or device.'
            : 'The graphics context was lost. Please reload the page.'}
        </p>
      )}
    </>
  )
}
