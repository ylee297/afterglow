import { useEffect, useMemo, useRef, useState } from 'react'
import { About } from './components/About'
import { CandleForm, type NewCandle } from './components/CandleForm'
import { CandleList } from './components/CandleList'
import { LightButton } from './components/LightButton'
import { MyCandles, type OwnItem } from './components/MyCandles'
import { CandleDetail } from './components/CandleDetail'
import { Menu } from './components/Menu'
import { PerfOverlay } from './components/PerfOverlay'
import { ZoomControls } from './components/ZoomControls'
import type { EngineEvents } from './engine/engine'
import { remainingMs } from './engine/lifetime'
import { pickInitialTier } from './engine/tierGovernor'
import { INITIAL_LIFE_MS, MAX_LIFE_MS, SUPPORT_EXTENSION_MS } from './engine/tokens'
import { useEngine } from './hooks/useEngine'
import { useLocale } from './hooks/useLocale'
import { useReducedMotion } from './hooks/useReducedMotion'
import { useTick } from './hooks/useTick'
import { t } from './i18n'
import { generateCandles } from './mock/candles'
import { pickSpot } from './mock/placement'
import { createRng } from './mock/rng'
import type { CandleSummary } from './types/candle'
import { startSimulator } from './mock/simulator'
import { getStory } from './mock/stories'
import { parseParams } from './perf/params'

export default function App() {
  const hostRef = useRef<HTMLDivElement>(null)
  const params = useMemo(() => parseParams(location.search), [])
  const locale = useLocale()
  const [startTier] = useState(
    () =>
      params.tier ??
      pickInitialTier({
        cores: navigator.hardwareConcurrency,
        memoryGB: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
      }),
  )
  useTick(30_000) // keeps the remaining-time text fresh
  const { reduced, calm, setCalm } = useReducedMotion()

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [supported, setSupported] = useState<ReadonlySet<string>>(new Set())
  const [reported, setReported] = useState<ReadonlySet<string>>(new Set())
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set())
  const [note, setNote] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [mineOpen, setMineOpen] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  /** True when the open candle came from a list, so keyboard focus should follow it. */
  const [focusDetail, setFocusDetail] = useState(false)
  /** The candles this visitor lit (mock: kept in memory only). */
  const [own, setOwn] = useState<ReadonlyMap<string, { content: string; preserve: boolean }>>(new Map())
  const ownCounter = useRef(0)
  /** Announced politely to screen readers: only the visitor's own actions. */
  const [live, setLive] = useState('')

  const events = useMemo<EngineEvents>(
    () => ({
      onSelect: (id) => {
        setSelectedId(id)
        setNote('')
        setFocusDetail(false)
      },
      onExpire: (id) => {
        setGone((s) => new Set(s).add(id))
        setOwn((m) => {
          if (!m.has(id)) return m
          const next = new Map(m)
          next.delete(id)
          return next
        })
      },
      onTierChange: () => {},
      onContextLost: () => {},
      onContextRestored: () => {},
    }),
    [],
  )
  const { engine, error } = useEngine(hostRef, {
    events,
    reducedMotion: reduced,
    tier: startTier,
    autoTier: params.auto,
    kind: params.engine,
  })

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

  // Dev-only: expose the engine for scripted checks.
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __engine?: unknown }).__engine = engine
  }, [engine])

  // `?cam=x,y,zoom` places the camera (repeatable views for measurement; works in production too).
  useEffect(() => {
    if (engine && params.cam) engine.camera.focusOn(params.cam.x, params.cam.y, { zoom: params.cam.zoom, instant: true })
  }, [engine, params.cam])

  const candle = engine && selectedId ? engine.getCandle(selectedId) : null

  function support() {
    if (!engine || !candle) return
    if (remainingMs(candle.expiresAt, engine.clock.now()) <= 0 || gone.has(candle.id)) {
      setNote(t('detail.out')) // an expired candle takes no more light
      return
    }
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

  function lightCandle(data: NewCandle) {
    if (!engine) return
    const now = engine.clock.now()
    const spot = pickSpot({ x: engine.camera.x, y: engine.camera.y }, engine.getCandlePositions(), createRng(Date.now() >>> 0))
    const c: CandleSummary = {
      id: `own-${ownCounter.current++}`,
      x: spot.x,
      y: spot.y,
      emotion: data.emotion,
      createdAt: now,
      expiresAt: now + INITIAL_LIFE_MS,
      supportCount: 0,
    }
    engine.addCandle(c, { own: true })
    setOwn((m) => new Map(m).set(c.id, { content: data.content, preserve: data.preserve }))
    setFormOpen(false)
    setLive(t('live.lit'))
  }

  function deleteOwn() {
    if (!engine || !candle) return
    const id = candle.id
    engine.selectCandle(null, { notify: true })
    engine.removeCandle(id, 'deleted')
    setOwn((m) => {
      const next = new Map(m)
      next.delete(id)
      return next
    })
    setLive(t('live.deleted'))
  }

  function choose(id: string) {
    setMineOpen(false)
    setListOpen(false)
    engine?.selectCandle(id, { glide: true, notify: true })
    setFocusDetail(true) // after onSelect, which resets it
  }

  function close() {
    engine?.selectCandle(null, { notify: true })
  }

  const ownItems: OwnItem[] = []
  if (engine) {
    for (const [id, info] of own) {
      const c = engine.getCandle(id)
      if (c) ownItems.push({ id, content: info.content, emotion: c.emotion, expiresAt: c.expiresAt })
    }
    ownItems.reverse() // newest first
  }
  const sheetOpen = aboutOpen || formOpen || mineOpen || listOpen

  return (
    <>
      <h1 className="sr-only">Afterglow</h1>
      <div ref={hostRef} className="lake" tabIndex={0} role="application" aria-label={t('lake.label')} />
      {params.perf && <PerfOverlay engine={engine} />}
      {error ? (
        <p className="fatal" role="alert">
          {error === 'webgl' ? t('error.webgl') : t('error.contextLost')}
        </p>
      ) : (
        engine && (
          <>
            <Menu
              onAbout={() => setAboutOpen(true)}
              onMine={() => setMineOpen(true)}
              onList={() => setListOpen(true)}
              calm={calm}
              onCalm={setCalm}
              sheetOpen={sheetOpen}
            />
            <ZoomControls onZoom={(f) => engine.zoomBy(f)} />
            {candle && (
              <CandleDetail
                key={candle.id}
                candle={candle}
                story={own.get(candle.id)?.content ?? getStory(candle.id, locale)}
                nowMs={engine.clock.now()}
                mine={own.has(candle.id)}
                preserve={own.get(candle.id)?.preserve ?? false}
                supported={supported.has(candle.id)}
                reported={reported.has(candle.id)}
                gone={gone.has(candle.id)}
                note={note}
                focusOnMount={focusDetail}
                onSupport={support}
                onDelete={deleteOwn}
                onReport={report}
                onClose={close}
              />
            )}
            {!sheetOpen && <LightButton onClick={() => setFormOpen(true)} />}
            {aboutOpen && <About onClose={() => setAboutOpen(false)} />}
            {formOpen && <CandleForm onSubmit={lightCandle} onCancel={() => setFormOpen(false)} />}
            {listOpen && (
              <CandleList
                candles={engine.getAllCandles()}
                storyOf={(c) => own.get(c.id)?.content ?? getStory(c.id, locale)}
                nowMs={engine.clock.now()}
                onChoose={choose}
                onClose={() => setListOpen(false)}
              />
            )}
            {mineOpen && (
              <MyCandles
                items={ownItems}
                nowMs={engine.clock.now()}
                onChoose={choose}
                onClose={() => setMineOpen(false)}
              />
            )}
            <p className="sr-only" role="status" aria-live="polite">
              {live}
            </p>
          </>
        )
      )}
    </>
  )
}
