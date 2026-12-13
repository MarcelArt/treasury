import { useEffect, useRef } from 'react'
import type { KeyboardEvent } from 'react'

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select, textarea, a[href], [tabindex]:not([tabindex="-1"])'

/**
 * Focus handling shared by `Dialog` and `Sheet`. On mount it moves focus into
 * the card (to `[data-autofocus]`, else the first control) and gives it back
 * to the opener on unmount. Put `onKeyDown` on the card: it keeps Tab inside
 * and closes on Escape. Both keys stop there, so a sheet opened from another
 * sheet handles them on its own.
 */
export function useModal(onClose: () => void) {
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
    event.stopPropagation()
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

  return { card, onKeyDown }
}
