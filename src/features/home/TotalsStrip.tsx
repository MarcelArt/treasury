import { useId } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { AmountText } from '#/features/money/AmountText'

/**
 * Home's totals readout (DESIGN.md "Readout"): one row per currency across
 * the active wallets, never converted. The first row is large and the rest
 * smaller, each with the currency symbol on the left.
 */
export function TotalsStrip({ totals }: { totals: ReadonlyArray<{ currency: string; total: number }> }) {
  const { m } = useI18n()
  const titleId = useId()
  return (
    <section aria-labelledby={titleId} className="readout mx-4 mt-0.5 rounded-plate px-[18px] py-3 md:mx-6">
      <div className="flex items-baseline justify-between gap-3 text-[13px] font-medium text-readout-muted">
        <h2 id={titleId}>{m.home.totals}</h2>
        {totals.length > 0 && <span className="hidden md:inline">{m.home.totalsHint}</span>}
      </div>
      {totals.length === 0 ? (
        <p className="pt-1.5 pb-0.5 text-[15px]">{m.home.noTotals}</p>
      ) : (
        <ul>
          {totals.map(({ currency, total }, i) => (
            <li key={currency}>
              <AmountText
                split
                amount={total}
                currency={currency}
                tone="balance"
                numberClassName={
                  i === 0 ? 'text-[36px] leading-[1.2] font-medium tracking-[-0.015em]' : 'text-[22px] leading-[1.3] font-medium'
                }
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
