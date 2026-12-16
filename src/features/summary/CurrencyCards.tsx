import { useI18n } from '#/lib/i18n/i18n'
import type { MonthlyTotals } from '#/lib/ledger/summary'
import { AmountText } from '#/features/money/AmountText'

/**
 * DESIGN.md "Summary cards": one readout per currency with its code and the
 * month, then Income and Expense in their inks (the labels say which; a zero
 * is muted) and the Net, signed and coloured by sign.
 */
export function CurrencyCards({ cards, monthName }: { cards: readonly MonthlyTotals[]; monthName: string }) {
  const { m } = useI18n()
  return (
    <div className="mx-4 mt-2.5 grid gap-2.5 md:mx-6 md:grid-cols-2 min-[62.5rem]:grid-cols-1">
      {cards.map((card) => (
        <section key={card.currency} aria-label={card.currency} className="readout rounded-plate px-4 pt-3 pb-3.5">
          <div className="flex items-baseline justify-between gap-3 text-[13px] font-medium text-readout-muted">
            <b className="text-sm font-bold text-readout-fg">{card.currency}</b>
            <span>{monthName}</span>
          </div>
          <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1">
            <dt className="text-sm font-medium text-readout-muted">{m.entries.income}</dt>
            <dd className="text-right text-lg font-semibold">
              <AmountText amount={card.income} currency={card.currency} className={card.income > 0 ? 'text-income' : 'text-readout-muted'} />
            </dd>
            <dt className="text-sm font-medium text-readout-muted">{m.entries.expense}</dt>
            <dd className="text-right text-lg font-semibold">
              <AmountText amount={card.expense} currency={card.currency} className={card.expense > 0 ? 'text-expense' : 'text-readout-muted'} />
            </dd>
            <dt className="mt-0.5 border-t border-readout-fg/18 pt-1.5 text-sm font-medium text-readout-muted">
              {m.summary.net}
            </dt>
            <dd className="mt-0.5 border-t border-readout-fg/18 pt-1.5 text-right text-2xl font-semibold">
              <AmountText
                amount={card.net}
                currency={card.currency}
                tone={card.net > 0 ? 'income' : card.net < 0 ? 'expense' : 'plain'}
              />
            </dd>
          </dl>
        </section>
      ))}
    </div>
  )
}
