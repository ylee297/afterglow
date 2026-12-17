import { useEffect, useRef, useState } from 'react'
import type { CandleSummary } from '../types/candle'
import { EMOTION_HEX } from '../engine/tokens'
import { formatDuration, getLocale, t } from '../i18n'
import { remainingMs } from '../engine/lifetime'

interface Props {
  candle: CandleSummary
  story: string
  nowMs: number
  mine: boolean
  supported: boolean
  reported: boolean
  gone: boolean
  preserve: boolean
  note: string
  /** Move keyboard focus to the panel (when it was opened from a list, not by tapping the lake). */
  focusOnMount: boolean
  onSupport: () => void
  onDelete: () => void
  onReport: () => void
  onClose: () => void
}

/** The story of the selected candle, as text on a soft scrim: no card, no border. */
export function CandleDetail(p: Props) {
  const [confirming, setConfirming] = useState(false)
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    if (p.focusOnMount) ref.current?.focus()
  }, [p.focusOnMount])
  const remaining = remainingMs(p.candle.expiresAt, p.nowMs)
  const out = p.gone || remaining <= 0
  return (
    <section
      ref={ref}
      className="detail"
      role="region"
      aria-label={t('detail.label')}
      tabIndex={-1}
      onKeyDown={(e) => e.key === 'Escape' && p.onClose()}
    >
      <p className="detail__story">{p.story}</p>
      <p className="detail__emotion">
        <span className="detail__dot" style={{ background: EMOTION_HEX[p.candle.emotion] }} aria-hidden="true" />
        {t(`emotion.${p.candle.emotion}`)}
      </p>
      <p className="detail__time">
        {out ? t('detail.out') : t('detail.remaining', { duration: formatDuration(remaining, getLocale()) })}
      </p>
      {p.mine && p.preserve && <p className="detail__time">{t('detail.preserve')}</p>}
      {confirming ? (
        <div className="detail__actions" role="alertdialog" aria-label={t('confirm.delete')}>
          <span>{t('confirm.delete')}</span>
          <button type="button" className="text-button" onClick={p.onDelete}>
            {t('confirm.yes')}
          </button>
          <button type="button" className="text-button" onClick={() => setConfirming(false)} autoFocus>
            {t('confirm.no')}
          </button>
        </div>
      ) : (
      <div className="detail__actions">
        {p.mine ? (
          <span className="detail__quiet">{t('detail.own')}</span>
        ) : (
          <button type="button" className="primary-button" onClick={p.onSupport} disabled={out}>
            {p.supported ? t('detail.supported') : t('detail.support')}
          </button>
        )}
        {!p.mine && (
          <button type="button" className="text-button" onClick={p.onReport} disabled={p.reported}>
            {p.reported ? t('detail.reported') : t('detail.report')}
          </button>
        )}
        {p.mine && (
          <button type="button" className="text-button" onClick={() => setConfirming(true)}>
            {t('detail.delete')}
          </button>
        )}
        <button type="button" className="text-button" onClick={p.onClose}>
          {t('detail.close')}
        </button>
      </div>
      )}
      <p className="detail__note" role="status">{p.note}</p>
    </section>
  )
}
