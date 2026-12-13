import { useI18n } from '#/lib/i18n/i18n'
import { formatAmount, formatAmountParts } from '#/lib/money/money'

/**
 * - `income`: "+" in the income ink
 * - `expense`: "−" in the expense ink
 * - `balance`: "−" and the expense ink only below zero
 * - `plain`: "−" below zero, no colour
 */
export type AmountTone = 'income' | 'expense' | 'balance' | 'plain'

/** U+2212, so the sign lines up with "+" in tabular figures. */
const MINUS = '−'

/**
 * DESIGN.md "AmountText": a formatted amount from hundredths, zero decimals
 * hidden, never wrapping. `data-sign` is the sign it shows ("negative",
 * "positive" or "zero"), so colour is never the only cue. Inside a readout
 * the income and expense inks switch to the readout's own (styles.css).
 */
export function AmountText({
  amount,
  currency,
  tone = 'plain',
  split = false,
  className = '',
  numberClassName = '',
}: {
  /** Hundredths. An income or expense amount is positive; a balance may be negative. */
  amount: number
  currency: string
  tone?: AmountTone
  /**
   * For large readouts: the currency symbol as a muted label on the left and
   * the signed number on the right (`numberClassName` sizes it).
   */
  split?: boolean
  className?: string
  numberClassName?: string
}) {
  const { intlLocale } = useI18n()
  const value = tone === 'income' ? Math.abs(amount) : tone === 'expense' ? -Math.abs(amount) : amount
  const sign = value < 0 ? 'negative' : value > 0 ? 'positive' : 'zero'
  const prefix = tone === 'income' ? '+' : value < 0 ? MINUS : ''
  const ink =
    tone === 'income' ? 'text-income' : tone === 'expense' || (tone === 'balance' && value < 0) ? 'text-expense' : ''

  if (split) {
    const { symbol, number } = formatAmountParts(value, currency, intlLocale)
    return (
      <span data-sign={sign} className={`flex items-baseline justify-between gap-3 ${className}`}>
        <span className="text-sm font-semibold whitespace-nowrap text-readout-muted">{symbol}</span>
        <span className={`whitespace-nowrap ${ink} ${numberClassName}`}>
          {prefix}
          {number}
        </span>
      </span>
    )
  }

  return (
    <span data-sign={sign} className={`whitespace-nowrap ${ink} ${className}`}>
      {prefix}
      {formatAmount(Math.abs(value), currency, intlLocale)}
    </span>
  )
}
