import { t } from '../i18n'

export function ZoomControls({ onZoom }: { onZoom: (factor: number) => void }) {
  return (
    <div className="zoom">
      <button type="button" className="round-button" aria-label={t('zoom.in')} onClick={() => onZoom(1.4)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
      </button>
      <button type="button" className="round-button" aria-label={t('zoom.out')} onClick={() => onZoom(1 / 1.4)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
      </button>
    </div>
  )
}
