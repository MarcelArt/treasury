import { useI18n } from '#/lib/i18n/i18n'
import { Icon } from '#/features/ui/Icon'
import { formatMonth, shiftMonth } from './summary-search'

const STEP_KEY = 'key mx-0.5 grid size-10 flex-none place-items-center rounded-full'

/**
 * DESIGN.md "MonthSwitcher": a recessed 48px slot holding ‹, the month name
 * and ›. Away from the current month, a "Back to this month" key under the name
 * jumps back to it; its hit area covers the whole centre of the slot.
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
    <div role="group" aria-label={m.summary.month} className="slot flex h-12 flex-1 items-center rounded-tile">
      <button type="button" aria-label={m.summary.prevMonth} onClick={() => onChange(shiftMonth(month, -1))} className={STEP_KEY}>
        <Icon name="chevLeft" size={20} strokeWidth={2} />
      </button>
      <div className="relative flex flex-1 flex-col items-center justify-center self-stretch px-1">
        <p aria-live="polite" className="text-base leading-tight font-bold whitespace-nowrap">
          {formatMonth(month, intlLocale)}
        </p>
        {!isCurrent && (
          <button
            type="button"
            onClick={() => onChange(currentMonth)}
            className="text-xs leading-tight font-semibold text-fg-muted underline decoration-border underline-offset-2 after:absolute after:inset-0 after:rounded-[10px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-focus"
          >
            {m.summary.backToThisMonth}
          </button>
        )}
      </div>
      <button type="button" aria-label={m.summary.nextMonth} onClick={() => onChange(shiftMonth(month, 1))} className={STEP_KEY}>
        <Icon name="chevRight" size={20} strokeWidth={2} />
      </button>
    </div>
  )
}
