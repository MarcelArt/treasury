import { useId, useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { useI18n } from '#/lib/i18n/i18n'
import type { TagTotal } from '#/lib/ledger/summary'
import { AmountText } from '#/features/money/AmountText'
import { monthDayRange } from './summary-search'

const ROW = 'grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1 border-b border-border py-2.5'

/**
 * DESIGN.md "Tag breakdown": the month's expenses per tag, grouped by
 * currency, largest first. Each row shows its share of that currency's
 * expense as a thin recessed bar and links to History filtered to the tag's
 * expenses that month (and wallet). Untagged expenses have no History filter,
 * so their row is not a link.
 */
export function TagBreakdown({
  tags,
  expenseByCurrency,
  month,
  walletId,
}: {
  /** From `tagBreakdown`: sorted by currency, then largest total first. */
  tags: readonly TagTotal[]
  /** Each currency's expense on its card: the 100% of the share bars. */
  expenseByCurrency: ReadonlyMap<string, number>
  month: string
  walletId?: string
}) {
  const { m } = useI18n()
  const idPrefix = useId()
  const groups = useMemo(() => {
    const byCurrency = new Map<string, TagTotal[]>()
    for (const row of tags) {
      const list = byCurrency.get(row.currency)
      if (list) list.push(row)
      else byCurrency.set(row.currency, [row])
    }
    return [...byCurrency]
  }, [tags])

  if (groups.length === 0) return null
  const { from, to } = monthDayRange(month)

  return (
    <div className="mt-1">
      {groups.map(([currency, rows]) => {
        const total = expenseByCurrency.get(currency) ?? 0
        const headingId = `${idPrefix}-${currency}`
        return (
          <section key={currency} aria-labelledby={headingId}>
            <h2 id={headingId} className="mx-5 mt-3.5 mb-1 flex min-h-8 items-center text-sm font-semibold text-fg-muted md:mx-6">
              {m.summary.byTag(currency)}
            </h2>
            <ul className="px-5 md:px-6">
              {rows.map((row) => {
                const share = total > 0 ? Math.min(100, (row.total / total) * 100) : 0
                const content = (
                  <>
                    {row.tag ? (
                      <b className="truncate text-[15px] font-semibold">{row.tag}</b>
                    ) : (
                      <span className="text-[15px] font-semibold text-fg-muted">{m.summary.untagged}</span>
                    )}
                    <AmountText amount={row.total} currency={currency} className="text-right text-[15px]" />
                    <span aria-hidden="true" className="slot col-span-full block h-1.5 overflow-hidden rounded-[3px]">
                      <span className="block h-full rounded-[3px] bg-expense/85" style={{ width: `${share.toFixed(1)}%` }} />
                    </span>
                  </>
                )
                return (
                  <li key={row.tag}>
                    {row.tag ? (
                      <Link
                        to="/history"
                        search={{ tags: [row.tag], type: 'expense', from, to, wallet: walletId }}
                        className={`${ROW} no-underline`}
                      >
                        {content}
                      </Link>
                    ) : (
                      <div className={ROW}>{content}</div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
      <p className="mx-5 mt-2 text-[13px] leading-[1.45] text-fg-muted md:mx-6">{m.summary.overlap}</p>
    </div>
  )
}
