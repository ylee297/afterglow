import { t } from '../i18n'

export function LightButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="light-button" onClick={onClick}>
      <span className="light-button__flame" aria-hidden="true" />
      {t('light.button')}
    </button>
  )
}
