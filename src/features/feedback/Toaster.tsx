import { useEffect, useState } from 'react'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { toast, useToast } from './toast-store'

/**
 * Compact flat toast notification styled with `shadcn/ui` popover tokens.
 * The live region stays mounted so screen readers announce each new toast.
 * The timer pauses while the pointer is over the toast or focus is inside it
 * so Undo actions can always be reached.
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
      className={cn(
        'pointer-events-none fixed inset-x-3 z-[90] md:inset-x-auto md:right-4 md:bottom-4 md:w-[340px]',
        raised
          ? 'bottom-[calc(96px+var(--sa-bottom))] max-md:group-has-[[data-fab]]/shell:bottom-[calc(144px+var(--sa-bottom))]'
          : 'bottom-[calc(16px+var(--sa-bottom))]',
      )}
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
          className="pointer-events-auto flex animate-toast-in items-center gap-3 rounded-lg border border-border bg-popover px-3.5 py-2.5 text-sm font-medium text-popover-foreground shadow-lg"
        >
          <span className="min-w-0 flex-1">{current.message}</span>
          {current.action && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="flex-none"
              onClick={() => {
                const { onAction } = current.action!
                toast.dismiss(current.id)
                void onAction()
              }}
            >
              {current.action.label}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
