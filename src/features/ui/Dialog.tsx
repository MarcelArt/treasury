import { useEffect, useRef } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select, textarea, a[href], [tabindex]:not([tabindex="-1"])'

/**
 * The centred dialog card (DESIGN.md "Dialog") over a scrim. It moves focus
 * inside on open (to `[data-autofocus]`, else the first control), keeps Tab
 * inside, closes on Escape or a scrim click, and gives focus back on close.
 */
export function Dialog({
  labelledBy,
  describedBy,
  role = 'dialog',
  onClose,
  children,
}: {
  /** Id of the dialog's title. */
  labelledBy: string
  describedBy?: string
  /** `alertdialog` for confirmations. */
  role?: 'dialog' | 'alertdialog'
  /** Escape and the scrim call it; pass a no-op while the dialog is busy. */
  onClose: () => void
  children: ReactNode
}) {
  const card = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const target =
      card.current?.querySelector<HTMLElement>('[data-autofocus]') ?? card.current?.querySelector<HTMLElement>(FOCUSABLE)
    ;(target ?? card.current)?.focus()
    return () => opener?.focus()
  }, [])

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
      return
    }
    if (event.key !== 'Tab' || !card.current) return
    const items = [...card.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[60]">
      <div className="absolute inset-0 bg-scrim" onClick={onClose} aria-hidden="true" />
      <div
        ref={card}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className="floating fixed inset-x-4 top-1/2 mx-auto max-w-[420px] -translate-y-1/2 rounded-dialog px-5 pt-[22px] pb-4 outline-none"
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}
