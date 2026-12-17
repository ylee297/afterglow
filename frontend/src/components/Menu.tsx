import { useEffect, useRef, useState } from 'react'
import { LOCALES, LOCALE_NAMES, getLocale, setLocale, t } from '../i18n'

interface Props {
  onAbout: () => void
  onMine: () => void
}

/** A single corner control that opens language and information. */
export function Menu({ onAbout, onMine }: Props) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className="menu" ref={ref}>
      <button
        type="button"
        className="round-button"
        aria-label={open ? t('menu.close') : t('menu.open')}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14" /></svg>
      </button>
      {open && (
        <div className="menu__panel" role="group" aria-label={t('menu.open')}>
          <p className="menu__heading">{t('menu.language')}</p>
          <div className="menu__row">
            {LOCALES.map((l) => (
              <button
                key={l}
                type="button"
                className="text-button"
                aria-pressed={getLocale() === l}
                lang={l}
                onClick={() => setLocale(l)}
              >
                {LOCALE_NAMES[l]}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="text-button"
            onClick={() => {
              setOpen(false)
              onMine()
            }}
          >
            {t('menu.mine')}
          </button>
          <button
            type="button"
            className="text-button"
            onClick={() => {
              setOpen(false)
              onAbout()
            }}
          >
            {t('menu.about')}
          </button>
        </div>
      )}
    </div>
  )
}
