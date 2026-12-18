import { useEffect, useState } from 'react'
import type { EngineStats, LakeEngine } from '../engine/api'

type Stats = EngineStats

/** Measurement overlay (`?perf=1`). Refreshes twice a second, never per frame. */
export function PerfOverlay({ engine }: { engine: LakeEngine | null }) {
  const [s, setS] = useState<Stats | null>(null)

  useEffect(() => {
    if (!engine) return
    const id = setInterval(() => {
      const stats = engine.getStats()
      setS(stats)
      // Also logged, so headless runs and remote devices can be read without a screenshot.
      console.info('[perf]', JSON.stringify(stats))
    }, 500)
    return () => clearInterval(id)
  }, [engine])

  if (!s) return null
  return (
    <pre className="perf" aria-hidden="true">
      {`${s.fps.toFixed(0)} fps  frame p50 ${s.p50.toFixed(1)} / p95 ${s.p95.toFixed(1)} ms\n` +
        `update (JS) p50 ${s.updateP50.toFixed(2)} / p95 ${s.updateP95.toFixed(2)} ms\n` +
        `${s.candles} candles  tier ${s.tier}  res ${s.resolution}`}
    </pre>
  )
}
