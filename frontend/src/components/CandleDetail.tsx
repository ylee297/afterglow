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
  note: string
  onSupport: () => void
  onReport: () => void
  onClose: () => void
}

/** The story of the selected candle, as text on a soft scrim: no card, no border. */
export function CandleDetail(p: Props) {
  const remaining = remainingMs(p.candle.expiresAt, p.nowMs)
  const out = p.gone || remaining <= 0
  return (
    <section className="detail" role="region" aria-label={t('detail.label')}>
      <p className="detail__story">{p.story}</p>
      <p className="detail__emotion">
        <span className="detail__dot" style={{ background: EMOTION_HEX[p.candle.emotion] }} aria-hidden="true" />
        {t(`emotion.${p.candle.emotion}`)}
      </p>
      <p className="detail__time">
        {out ? t('detail.out') : t('detail.remaining', { duration: formatDuration(remaining, getLocale()) })}
      </p>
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
        <button type="button" className="text-button" onClick={p.onClose}>
          {t('detail.close')}
        </button>
      </div>
      <p className="detail__note" role="status">{p.note}</p>
    </section>
  )
}
