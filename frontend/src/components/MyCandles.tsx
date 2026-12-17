import { useEffect } from 'react'
import type { Emotion } from '../types/candle'
import { EMOTION_HEX } from '../engine/tokens'
import { remainingMs } from '../engine/lifetime'
import { formatDuration, getLocale, t } from '../i18n'

export interface OwnItem {
  id: string
  content: string
  emotion: Emotion
  expiresAt: number
}

interface Props {
  items: OwnItem[]
  nowMs: number
  onChoose: (id: string) => void
  onClose: () => void
}

export function MyCandles({ items, nowMs, onChoose, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="mine-title">
      <div className="sheet__body">
        <h2 id="mine-title">{t('mine.title')}</h2>
        {items.length === 0 ? (
          <p className="sheet__quiet">{t('mine.empty')}</p>
        ) : (
          <ul className="candle-list">
            {items.map((it) => (
              <li key={it.id}>
                <button type="button" className="candle-list__item" onClick={() => onChoose(it.id)}>
                  <span className="chip__dot" style={{ background: EMOTION_HEX[it.emotion] }} aria-hidden="true" />
                  <span className="candle-list__text">{it.content}</span>
                  <span className="candle-list__meta">
                    {t(`emotion.${it.emotion}`)}, {formatDuration(remainingMs(it.expiresAt, nowMs), getLocale()) || t('detail.out')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="text-button" onClick={onClose} autoFocus={items.length === 0}>
          {t('about.close')}
        </button>
      </div>
    </div>
  )
}
