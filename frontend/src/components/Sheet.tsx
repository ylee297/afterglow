import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  /** Id of the heading that names the dialog. */
  labelledBy: string
  onClose: () => void
  children: ReactNode
}

/**
 * A full-screen modal built on the native `<dialog>`: the browser traps focus, makes the rest
 * of the page inert, closes on Escape, and returns focus to whatever opened it.
 */
export function Sheet({ labelledBy, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (!d.open) d.showModal()
    return () => {
      if (d.open) d.close()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      {children}
    </dialog>
  )
}
