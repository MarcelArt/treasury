import { useId, useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRightIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import type { TagTotal } from '#/lib/ledger/summary'
import { AmountText } from '#/features/money/AmountText'
import { Card } from '#/components/ui/card'
import { monthDayRange } from './summary-search'

const ROW = 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-3.5 py-2.5'

/**
 * Expenses per tag for the selected month, grouped by currency (largest first).
 * Each tagged row links to `/history` filtered to that tag's expenses in the month.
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
    <div className="flex min-w-0 flex-col gap-3">
      {groups.map(([currency, rows]) => {
        const total = expenseByCurrency.get(currency) ?? 0
        const headingId = `${idPrefix}-${currency}`
        return (
          <section key={currency} aria-labelledby={headingId}>
            <Card className="gap-0 overflow-hidden py-0">
              <div className="border-b border-border bg-muted/40 px-3.5 py-2">
                <h2 id={headingId} className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {m.summary.byTag(currency)}
                </h2>
              </div>
              <ul className="divide-y divide-border">
                {rows.map((row) => {
                  const share = total > 0 ? Math.min(100, (row.total / total) * 100) : 0
                  const content = (
                    <>
                      {row.tag ? (
                        <b className="truncate text-sm font-medium text-foreground">{row.tag}</b>
                      ) : (
                        <span className="text-sm font-medium text-muted-foreground">{m.summary.untagged}</span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <AmountText
                          amount={row.total}
                          currency={currency}
                          className="text-right text-sm font-medium tabular-nums"
                        />
                        {row.tag && (
                          <ChevronRightIcon
                            className="size-3.5 flex-none text-muted-foreground/70 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                      <span aria-hidden="true" className="col-span-full block h-1.5 overflow-hidden rounded-full bg-muted">
                        <span
                          className="block h-full rounded-full bg-expense/85"
                          style={{ width: `${share.toFixed(1)}%` }}
                        />
                      </span>
                    </>
                  )
                  return (
                    <li key={row.tag}>
                      {row.tag ? (
                        <Link
                          to="/history"
                          search={{ tags: [row.tag], type: 'expense', from, to, wallet: walletId }}
                          className={`group ${ROW} no-underline transition-colors hover:bg-muted/50`}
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
            </Card>
          </section>
        )
      })}
      <p className="text-xs leading-relaxed text-muted-foreground">{m.summary.overlap}</p>
    </div>
  )
}
