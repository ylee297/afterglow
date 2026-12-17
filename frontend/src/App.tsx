import { useMemo, useRef } from 'react'
import { useEngine } from './hooks/useEngine'
import type { EngineEvents } from './engine/engine'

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
  const { error } = useEngine(hostRef, { events, reducedMotion: false })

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
