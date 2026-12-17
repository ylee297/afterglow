import { useState } from 'react'
import type { CandleSummary } from '../types/candle'
import { EMOTION_HEX } from '../engine/tokens'
import { remainingMs } from '../engine/lifetime'
import { formatDuration, getLocale, t } from '../i18n'
import { Sheet } from './Sheet'

interface Props {
  candles: CandleSummary[]
  /** The text shown for a candle (its story). */
  storyOf: (c: CandleSummary) => string
  nowMs: number
  onChoose: (id: string) => void
  onClose: () => void
}

const PAGE = 100

/**
 * The accessible way around the lake: every candle as a real list item, newest first. Only a
 * window of it is in the DOM at a time, so a thousand candles do not mean a thousand nodes.
 */
export function CandleList({ candles, storyOf, nowMs, onChoose, onClose }: Props) {
  const [shown, setShown] = useState(PAGE)
  const sorted = [...candles].sort((a, b) => b.createdAt - a.createdAt)

  return (
    <Sheet labelledBy="list-title" onClose={onClose}>
      <div className="sheet__body">
        <h2 id="list-title">{t('list.title')}</h2>
        {sorted.length === 0 ? (
          <p className="sheet__quiet">{t('list.empty')}</p>
        ) : (
          <ul className="candle-list">
            {sorted.slice(0, shown).map((c) => (
              <li key={c.id}>
                <button type="button" className="candle-list__item" onClick={() => onChoose(c.id)}>
                  <span className="chip__dot" style={{ background: EMOTION_HEX[c.emotion] }} aria-hidden="true" />
                  <span className="candle-list__text">{storyOf(c).split('\n')[0]}</span>
                  <span className="candle-list__meta">
                    {t(`emotion.${c.emotion}`)}, {formatDuration(remainingMs(c.expiresAt, nowMs), getLocale()) || t('detail.out')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {sorted.length > shown && (
          <button type="button" className="text-button" onClick={() => setShown((n) => n + PAGE)}>
            {t('list.more')}
          </button>
        )}
        <button type="button" className="text-button" onClick={onClose} autoFocus={sorted.length === 0}>
          {t('about.close')}
        </button>
      </div>
    </Sheet>
  )
}
