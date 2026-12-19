import { useI18n } from '#/lib/i18n/i18n'
import type { MonthlyTotals } from '#/lib/ledger/summary'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'
import { AmountText } from '#/features/money/AmountText'
import { Badge } from '#/components/ui/badge'
import { Card } from '#/components/ui/card'

/**
 * Full-width per-currency KPI band showing Income, Expense, and signed Net for
 * the selected month. Expands a single currency into a 3-column horizontal KPI
 * strip on desktop and balances 2–3+ currencies across the full workspace width.
 */
export function CurrencyCards({ cards, monthName }: { cards: readonly MonthlyTotals[]; monthName: string }) {
  const { m } = useI18n()
  const { privacyMode } = useDeviceSettings()
  const single = cards.length === 1

  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-3',
        cards.length === 2 && 'md:grid-cols-2',
        cards.length >= 3 && 'md:grid-cols-2 xl:grid-cols-3',
      )}
    >
      {cards.map((card) => (
        <section key={card.currency} aria-label={card.currency} className="min-w-0">
          <Card className="gap-0 overflow-hidden py-0">
            <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/40 px-3.5 py-2">
              <Badge variant="outline" className="bg-card font-semibold">
                {card.currency}
              </Badge>
              <span className="text-xs font-medium text-muted-foreground">{monthName}</span>
            </div>

            {single ? (
              <dl className="grid grid-cols-1 divide-y divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="flex items-baseline justify-between gap-2 px-3.5 py-2.5 sm:flex-col sm:items-stretch sm:gap-1 sm:py-3">
                  <dt className="text-xs font-medium text-muted-foreground">{m.entries.income}</dt>
                  <dd className="text-right text-sm font-semibold tabular-nums sm:text-left sm:text-lg">
                    <AmountText
                      amount={card.income}
                      currency={card.currency}
                      className={privacyMode ? undefined : card.income > 0 ? 'text-income' : 'text-muted-foreground'}
                    />
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2 px-3.5 py-2.5 sm:flex-col sm:items-stretch sm:gap-1 sm:py-3">
                  <dt className="text-xs font-medium text-muted-foreground">{m.entries.expense}</dt>
                  <dd className="text-right text-sm font-semibold tabular-nums sm:text-left sm:text-lg">
                    <AmountText
                      amount={card.expense}
                      currency={card.currency}
                      className={privacyMode ? undefined : card.expense > 0 ? 'text-expense' : 'text-muted-foreground'}
                    />
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2 bg-muted/20 px-3.5 py-2.5 sm:flex-col sm:items-stretch sm:gap-1 sm:py-3">
                  <dt className="text-xs font-medium text-muted-foreground">{m.summary.net}</dt>
                  <dd className="text-right text-base font-semibold tabular-nums sm:text-left sm:text-xl">
                    <AmountText
                      amount={card.net}
                      currency={card.currency}
                      tone={card.net > 0 ? 'income' : card.net < 0 ? 'expense' : 'plain'}
                    />
                  </dd>
                </div>
              </dl>
            ) : (
              <dl
                className={cn(
                  'grid grid-cols-2 divide-y divide-border',
                  cards.length === 2 && '2xl:grid-cols-3 2xl:divide-x 2xl:divide-y-0',
                )}
              >
                <div
                  className={cn(
                    'flex flex-col gap-0.5 border-r border-border px-3.5 py-2.5',
                    cards.length === 2 && '2xl:border-r-0',
                  )}
                >
                  <dt className="text-xs font-medium text-muted-foreground">{m.entries.income}</dt>
                  <dd className="truncate text-[17px] font-semibold tabular-nums">
                    <AmountText
                      amount={card.income}
                      currency={card.currency}
                      className={privacyMode ? undefined : card.income > 0 ? 'text-income' : 'text-muted-foreground'}
                    />
                  </dd>
                </div>
                <div className="flex flex-col gap-0.5 px-3.5 py-2.5">
                  <dt className="text-xs font-medium text-muted-foreground">{m.entries.expense}</dt>
                  <dd className="truncate text-[17px] font-semibold tabular-nums">
                    <AmountText
                      amount={card.expense}
                      currency={card.currency}
                      className={privacyMode ? undefined : card.expense > 0 ? 'text-expense' : 'text-muted-foreground'}
                    />
                  </dd>
                </div>
                <div
                  className={cn(
                    'col-span-2 flex items-baseline justify-between gap-3 bg-muted/20 px-3.5 py-2.5',
                    cards.length === 2 && '2xl:col-span-1 2xl:flex-col 2xl:items-stretch 2xl:justify-start 2xl:gap-0.5',
                  )}
                >
                  <dt className="text-xs font-medium text-muted-foreground">{m.summary.net}</dt>
                  <dd className="truncate text-right text-lg font-semibold tabular-nums 2xl:text-left">
                    <AmountText
                      amount={card.net}
                      currency={card.currency}
                      tone={card.net > 0 ? 'income' : card.net < 0 ? 'expense' : 'plain'}
                    />
                  </dd>
                </div>
              </dl>
            )}
          </Card>
        </section>
      ))}
    </div>
  )
}
