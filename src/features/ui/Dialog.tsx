import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useModal } from './use-modal'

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
  const { card, onKeyDown } = useModal(onClose)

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
