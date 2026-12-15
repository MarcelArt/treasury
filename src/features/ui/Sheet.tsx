import { useId } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useI18n } from '#/lib/i18n/i18n'
import { Icon } from './Icon'
import { useModal } from './use-modal'

const ROUND_KEY = 'key grid size-11 flex-none place-items-center rounded-full'

/**
 * DESIGN.md "Sheet": a bottom sheet on phones (grab handle, 28px top radius,
 * capped at 100% − 40px and scrolling inside) and a centred 520px card on
 * tablets, over a scrim. Focus and keys work as in `Dialog`. The header holds
 * the title and a × key, or a ‹ key on the left when `back` names it: a sheet
 * opened from another sheet goes back to it.
 */
export function Sheet({
  title,
  onClose,
  back,
  headerAction,
  children,
}: {
  title: string
  /** Escape, the scrim and the header key call it. */
  onClose: () => void
  /** The ‹ key's label, e.g. "Back"; without it the header has a × key. */
  back?: string
  /** Optional control between the title and the × key (e.g. "Clear all"). */
  headerAction?: ReactNode
  children: ReactNode
}) {
  const { m } = useI18n()
  const titleId = useId()
  const { card, onKeyDown } = useModal(onClose)

  return createPortal(
    <div className="fixed inset-0 z-[60]">
      <div className="absolute inset-0 bg-scrim" onClick={onClose} aria-hidden="true" />
      <div
        ref={card}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className="floating fixed inset-x-0 bottom-0 max-h-[calc(100%-40px-var(--sa-top))] animate-sheet-in overflow-y-auto overscroll-contain rounded-t-sheet px-4 pt-2 pb-[calc(20px+var(--sa-bottom))] outline-none md:top-1/2 md:right-auto md:bottom-auto md:left-1/2 md:max-h-[calc(100%-64px)] md:w-[520px] md:-translate-x-1/2 md:-translate-y-1/2 md:animate-none md:rounded-dialog md:px-[22px] md:pt-3 md:pb-[22px]"
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-0.5 h-[5px] w-10 rounded-[3px] bg-border shadow-[inset_0_1px_1px_oklch(0_0_0/.15)] md:hidden"
        />
        <div className="flex min-h-12 items-center gap-2.5">
          {back && (
            <button type="button" className={ROUND_KEY} aria-label={back} onClick={onClose}>
              <Icon name="chevLeft" size={18} strokeWidth={2} />
            </button>
          )}
          <h2 id={titleId} className="min-w-0 flex-1 text-[19px] leading-[1.3] font-bold">
            {title}
          </h2>
          {headerAction}
          {!back && (
            <button type="button" className={ROUND_KEY} aria-label={m.common.close} onClick={onClose}>
              <Icon name="x" size={18} strokeWidth={2} />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
