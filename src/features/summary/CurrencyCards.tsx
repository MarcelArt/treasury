import { useI18n } from '#/lib/i18n/i18n'
import type { MonthlyTotals } from '#/lib/ledger/summary'
import { AmountText } from '#/features/money/AmountText'
import { Badge } from '#/components/ui/badge'
import { Card } from '#/components/ui/card'

/**
 * Per-currency summary cards showing Income, Expense, and signed Net for the selected month.
 */
export function CurrencyCards({ cards, monthName }: { cards: readonly MonthlyTotals[]; monthName: string }) {
  const { m } = useI18n()
  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
      {cards.map((card) => (
        <section key={card.currency} aria-label={card.currency}>
          <Card className="gap-2.5 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <Badge variant="outline" className="font-semibold">
                {card.currency}
              </Badge>
              <span className="text-xs text-muted-foreground">{monthName}</span>
            </div>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1.5">
              <dt className="text-xs font-medium text-muted-foreground">{m.entries.income}</dt>
              <dd className="text-right text-sm font-semibold tabular-nums">
                <AmountText
                  amount={card.income}
                  currency={card.currency}
                  className={card.income > 0 ? 'text-income' : 'text-muted-foreground'}
                />
              </dd>
              <dt className="text-xs font-medium text-muted-foreground">{m.entries.expense}</dt>
              <dd className="text-right text-sm font-semibold tabular-nums">
                <AmountText
                  amount={card.expense}
                  currency={card.currency}
                  className={card.expense > 0 ? 'text-expense' : 'text-muted-foreground'}
                />
              </dd>
              <dt className="mt-0.5 border-t border-border pt-1.5 text-xs font-medium text-muted-foreground">
                {m.summary.net}
              </dt>
              <dd className="mt-0.5 border-t border-border pt-1.5 text-right text-lg font-semibold tabular-nums">
                <AmountText
                  amount={card.net}
                  currency={card.currency}
                  tone={card.net > 0 ? 'income' : card.net < 0 ? 'expense' : 'plain'}
                />
              </dd>
            </dl>
          </Card>
        </section>
      ))}
    </div>
  )
}
