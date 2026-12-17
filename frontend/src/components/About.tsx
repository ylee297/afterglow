import { t } from '../i18n'
import { Sheet } from './Sheet'

export function About({ onClose }: { onClose: () => void }) {
  return (
    <Sheet labelledBy="about-title" onClose={onClose}>
      <div className="sheet__body">
        <h2 id="about-title">{t('about.title')}</h2>
        <p className="sheet__lead">{t('about.tagline')}</p>
        <p>{t('about.public')}</p>
        <p>{t('about.life')}</p>
        <p>{t('about.retention')}</p>
        <p>{t('about.anonymous')}</p>
        <p className="sheet__quiet">{t('about.mock')}</p>
        <button type="button" className="text-button" onClick={onClose} autoFocus>
          {t('about.close')}
        </button>
      </div>
    </Sheet>
  )
}
