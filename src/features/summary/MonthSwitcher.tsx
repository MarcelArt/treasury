import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { Button } from '#/components/ui/button'
import { formatMonth, shiftMonth } from './summary-search'

/**
 * Compact month switcher holding ‹, the active month name, ›, and an optional
 * "Back to this month" shortcut whenever viewing another month.
 */
export function MonthSwitcher({
  month,
  currentMonth,
  onChange,
}: {
  /** "YYYY-MM" */
  month: string
  currentMonth: string
  onChange: (month: string) => void
}) {
  const { m, intlLocale } = useI18n()
  const isCurrent = month === currentMonth

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label={m.summary.month}
        className="inline-flex h-10 items-center gap-1 rounded-md border border-border bg-card px-1 md:h-9"
      >
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={m.summary.prevMonth}
          onClick={() => onChange(shiftMonth(month, -1))}
        >
          <ChevronLeftIcon className="size-4" aria-hidden="true" />
        </Button>
        <p aria-live="polite" className="min-w-[136px] px-2 text-center text-sm font-semibold whitespace-nowrap text-foreground">
          {formatMonth(month, intlLocale)}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={m.summary.nextMonth}
          onClick={() => onChange(shiftMonth(month, 1))}
        >
          <ChevronRightIcon className="size-4" aria-hidden="true" />
        </Button>
      </div>
      {!isCurrent && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9 text-xs text-muted-foreground hover:text-foreground"
          onClick={() => onChange(currentMonth)}
        >
          {m.summary.backToThisMonth}
        </Button>
      )}
    </div>
  )
}
