import { useId } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { AmountText } from '#/features/money/AmountText'
import { Card } from '#/components/ui/card'

/**
 * Compact per-currency totals strip across active wallets, never converted.
 */
export function TotalsStrip({ totals }: { totals: ReadonlyArray<{ currency: string; total: number }> }) {
  const { m } = useI18n()
  const titleId = useId()

  return (
    <section aria-labelledby={titleId}>
      <Card className="gap-1.5 px-3.5 py-2.5">
        <div className="flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
          <h2 id={titleId} className="font-medium">
            {m.home.totals}
          </h2>
          {totals.length > 0 && <span className="hidden md:inline">{m.home.totalsHint}</span>}
        </div>
        {totals.length === 0 ? (
          <p className="text-sm text-muted-foreground">{m.home.noTotals}</p>
        ) : (
          <ul className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
            {totals.map(({ currency, total }) => (
              <li key={currency} className="flex items-baseline gap-1.5">
                <AmountText
                  amount={total}
                  currency={currency}
                  tone="balance"
                  className="text-xl font-semibold tracking-[-0.015em]"
                />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  )
}
