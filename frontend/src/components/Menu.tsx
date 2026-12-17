import { useEffect, useRef, useState } from 'react'
import { LOCALES, LOCALE_NAMES, getLocale, setLocale, t } from '../i18n'

interface Props {
  onAbout: () => void
  onMine: () => void
  onList: () => void
  calm: boolean
  onCalm: (on: boolean) => void
  /** True while a full-screen dialog is open on top of the lake. */
  sheetOpen: boolean
}

/** A single corner control that opens language and information. */
export function Menu({ onAbout, onMine, onList, calm, onCalm, sheetOpen }: Props) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const wasSheetOpen = useRef(false)

  // The menu stays open behind a dialog, so focus returns to the item that opened it. When the
  // dialog closes the menu closes too, and focus goes to its toggle unless it already moved on.
  useEffect(() => {
    if (wasSheetOpen.current && !sheetOpen) {
      setOpen(false)
      const active = document.activeElement
      if (!active || active === document.body || ref.current?.contains(active)) toggleRef.current?.focus()
    }
    wasSheetOpen.current = sheetOpen
  }, [sheetOpen])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className="menu" ref={ref}>
      <button
        ref={toggleRef}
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
          <button type="button" className="text-button" aria-pressed={calm} onClick={() => onCalm(!calm)}>
            {t('menu.calm')}
          </button>
          <button
            type="button"
            className="text-button"
            onClick={onList}
          >
            {t('menu.candles')}
          </button>
          <button
            type="button"
            className="text-button"
            onClick={onMine}
          >
            {t('menu.mine')}
          </button>
          <button
            type="button"
            className="text-button"
            onClick={onAbout}
          >
            {t('menu.about')}
          </button>
        </div>
      )}
    </div>
  )
}
