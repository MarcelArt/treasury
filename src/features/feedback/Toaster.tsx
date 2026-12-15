import { useEffect, useState } from 'react'
import { toast, useToast } from './toast-store'

/**
 * DESIGN.md "Toast": an inverted-ink pill with the message and at most one
 * action. The live region is always mounted, so screen readers announce each
 * new toast. On phones it sits above the bottom navigation, or above the +
 * key when `raised`; on tablets bottom-right, 380px wide. The timer waits
 * while the pointer is over the toast or focus is inside it, so its action
 * can always be reached.
 */
export function Toaster({ raised = false }: { raised?: boolean }) {
  const current = useToast()
  const [held, setHeld] = useState(false)

  useEffect(() => {
    if (!current || held || !Number.isFinite(current.durationMs)) return
    const timer = setTimeout(() => toast.dismiss(current.id), current.durationMs)
    return () => clearTimeout(timer)
  }, [current, held])

  // A new toast starts its own full time, wherever the pointer was.
  useEffect(() => setHeld(false), [current?.id])

  return (
    <div
      aria-live="polite"
      className={`pointer-events-none fixed inset-x-3 z-[90] md:inset-x-auto md:right-6 md:bottom-6 md:w-[380px] ${
        raised ? 'bottom-[calc(150px+var(--sa-bottom))]' : 'bottom-[calc(76px+var(--sa-bottom))]'
      }`}
    >
      {current && (
        <div
          key={current.id}
          role="status"
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setHeld(false)
          }}
          className="pointer-events-auto flex min-h-[52px] animate-toast-in items-center gap-3 rounded-plate bg-[var(--toast-bg)] py-1.5 pr-1.5 pl-4 text-[15px] font-medium text-[var(--toast-fg)] shadow-[0_10px_28px_var(--drop)]"
        >
          <span className="min-w-0 flex-1">{current.message}</span>
          {current.action && (
            <button
              type="button"
              className="min-h-11 flex-none rounded-xl px-3.5 font-bold text-[var(--toast-action)]"
              onClick={() => {
                const { onAction } = current.action!
                toast.dismiss(current.id)
                void onAction()
              }}
            >
              {current.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
