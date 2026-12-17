import { useEffect, useMemo, useRef } from 'react'
import { useEngine } from './hooks/useEngine'
import type { EngineEvents } from './engine/engine'
import { generateCandles } from './mock/candles'

export default function App() {
  const hostRef = useRef<HTMLDivElement>(null)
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
    if (engine) engine.setCandles(generateCandles(100, 1, Date.now()))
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
      <div ref={hostRef} className="lake" />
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
