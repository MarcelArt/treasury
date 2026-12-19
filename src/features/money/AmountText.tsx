import { useI18n } from '#/lib/i18n/i18n'
import { formatAmount, formatAmountParts } from '#/lib/money/money'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'

/**
 * - `income`: "+" in the income ink
 * - `expense`: "−" in the expense ink
 * - `balance`: "−" and the expense ink only below zero
 * - `plain`: "−" below zero, no colour
 */
export type AmountTone = 'income' | 'expense' | 'balance' | 'plain'

/** Shared privacy mask string reused by Gold weight/count helpers. */
export const PRIVACY_MASK = '••••••'

/** U+2212, so the sign lines up with "+" in tabular figures. */
const MINUS = '−'

/**
 * DESIGN.md "AmountText": a formatted amount from hundredths, zero decimals
 * hidden, never wrapping. `data-sign` is the sign it shows ("negative",
 * "positive", "zero", or "masked"), so colour is never the only cue.
 */
export function AmountText({
  amount,
  currency,
  tone = 'plain',
  split = false,
  allowPrivacy = true,
  className = '',
  numberClassName = '',
}: {
  /** Hundredths. An income or expense amount is positive; a balance may be negative. */
  amount: number
  currency: string
  tone?: AmountTone
  /**
   * Optional split layout: the currency symbol as a muted label on the left and
   * the signed number on the right (`numberClassName` sizes it).
   */
  split?: boolean
  /** Set false only for public market rates (such as scraped gold price tables). */
  allowPrivacy?: boolean
  className?: string
  numberClassName?: string
}) {
  const { m, intlLocale } = useI18n()
  const { privacyMode } = useDeviceSettings()

  if (allowPrivacy && privacyMode) {
    return (
      <span
        data-masked="true"
        data-sign="masked"
        aria-label={m.privacy.maskedLabel}
        className={cn(className, 'whitespace-nowrap text-muted-foreground')}
      >
        {PRIVACY_MASK}
      </span>
    )
  }

  const value = tone === 'income' ? Math.abs(amount) : tone === 'expense' ? -Math.abs(amount) : amount
  const sign = value < 0 ? 'negative' : value > 0 ? 'positive' : 'zero'
  const prefix = tone === 'income' ? '+' : value < 0 ? MINUS : ''
  const ink =
    tone === 'income' ? 'text-income' : tone === 'expense' || (tone === 'balance' && value < 0) ? 'text-expense' : ''

  if (split) {
    const { symbol, number } = formatAmountParts(value, currency, intlLocale)
    return (
      <span data-sign={sign} className={`flex items-baseline justify-between gap-3 ${className}`}>
        <span className="text-sm font-semibold whitespace-nowrap text-muted-foreground">{symbol}</span>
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
