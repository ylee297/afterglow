import { useEffect, useMemo, useRef, useState } from 'react'
import { About } from './components/About'
import { CandleDetail } from './components/CandleDetail'
import { Menu } from './components/Menu'
import { PerfOverlay } from './components/PerfOverlay'
import { ZoomControls } from './components/ZoomControls'
import type { EngineEvents } from './engine/engine'
import { MAX_LIFE_MS, SUPPORT_EXTENSION_MS } from './engine/tokens'
import { useEngine } from './hooks/useEngine'
import { useLocale } from './hooks/useLocale'
import { useTick } from './hooks/useTick'
import { t } from './i18n'
import { generateCandles } from './mock/candles'
import { startSimulator } from './mock/simulator'
import { getStory } from './mock/stories'
import { parseParams } from './perf/params'

export default function App() {
  const hostRef = useRef<HTMLDivElement>(null)
  const params = useMemo(() => parseParams(location.search), [])
  const locale = useLocale()
  useTick(30_000) // keeps the remaining-time text fresh

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [supported, setSupported] = useState<ReadonlySet<string>>(new Set())
  const [reported, setReported] = useState<ReadonlySet<string>>(new Set())
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set())
  const [note, setNote] = useState('')

  const events = useMemo<EngineEvents>(
    () => ({
      onSelect: (id) => {
        setSelectedId(id)
        setNote('')
      },
      onExpire: (id) => setGone((s) => new Set(s).add(id)),
      onTierChange: () => {},
      onContextLost: () => {},
    }),
    [],
  )
  const { engine, error } = useEngine(hostRef, { events, reducedMotion: false })

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  useEffect(() => {
    if (!engine) return
    const initial = generateCandles(params.count, 1, engine.clock.now())
    engine.setCandles(initial)
    engine.resetStats()
    if (!params.sim) return
    // Mock "other people": candles appear, get supported and disappear. Leaves the selected one alone.
    return startSimulator(engine, {
      clock: engine.clock,
      seed: 7,
      ratePerMin: 8,
      initial,
      isProtected: (id) => engine.selected === id,
      current: (id) => engine.getCandle(id),
    })
  }, [engine, params.count, params.sim])

  // Dev-only: expose the engine for scripted checks, and `?cam=x,y,zoom` to place the camera.
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __engine?: unknown }).__engine = engine
    if (!engine || !import.meta.env.DEV) return
    const cam = new URLSearchParams(location.search).get('cam')
    if (!cam) return
    const [x, y, zoom] = cam.split(',').map(Number)
    engine.camera.focusOn(x, y, { zoom, instant: true })
  }, [engine])

  const candle = engine && selectedId ? engine.getCandle(selectedId) : null

  function support() {
    if (!engine || !candle) return
    if (supported.has(candle.id)) {
      setNote(t('err.alreadySupported'))
      return
    }
    const expiresAt = Math.min(candle.expiresAt + SUPPORT_EXTENSION_MS, candle.createdAt + MAX_LIFE_MS)
    engine.updateCandle(candle.id, { expiresAt, supportCount: candle.supportCount + 1 }, 'own')
    setSupported((s) => new Set(s).add(candle.id))
    setNote(t('live.added'))
  }

  function report() {
    if (!candle) return
    setReported((s) => new Set(s).add(candle.id))
    setNote(t('detail.reported'))
  }

  function close() {
    engine?.selectCandle(null, { notify: true })
  }

  return (
    <>
      <div ref={hostRef} className="lake" tabIndex={0} role="application" aria-label={t('lake.label')} />
      {params.perf && <PerfOverlay engine={engine} />}
      {error ? (
        <p className="fatal" role="alert">
          {error === 'webgl' ? t('error.webgl') : t('error.contextLost')}
        </p>
      ) : (
        engine && (
          <>
            <Menu onAbout={() => setAboutOpen(true)} />
            <ZoomControls onZoom={(f) => engine.zoomBy(f)} />
            {candle && (
              <CandleDetail
                key={candle.id}
                candle={candle}
                story={getStory(candle.id, locale)}
                nowMs={engine.clock.now()}
                mine={false}
                supported={supported.has(candle.id)}
                reported={reported.has(candle.id)}
                gone={gone.has(candle.id)}
                note={note}
                onSupport={support}
                onReport={report}
                onClose={close}
              />
            )}
            {aboutOpen && <About onClose={() => setAboutOpen(false)} />}
          </>
        )
      )}
    </>
  )
}
