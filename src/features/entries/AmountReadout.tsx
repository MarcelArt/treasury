import { useI18n } from '#/lib/i18n/i18n'
import { Icon } from '#/features/ui/Icon'
import { formatTypedAmount } from './keypad-text'

export type AmountKind = 'expense' | 'income' | 'transfer'

/** The typed amount steps down from 40px as it grows: 13 / 16 / 19 characters (DESIGN.md "Typography"). */
export function readoutFontSize(formatted: string, base = 40): number {
  const n = formatted.length
  if (n <= 13) return base
  if (n <= 16) return base - 6
  if (n <= 19) return base - 11
  return base - 15
}

/** − for an expense, + for an income, ⇄ for a transfer, in the readout's own inks. */
export function AmountSign({ kind }: { kind: AmountKind }) {
  if (kind === 'transfer') {
    return (
      <span className="flex text-readout-muted">
        <Icon name="transfer" size={26} strokeWidth={2} />
      </span>
    )
  }
  return (
    <span className={`mr-0.5 ${kind === 'income' ? 'text-[var(--readout-inc)]' : 'text-[var(--readout-exp)]'}`}>
      {kind === 'income' ? '+' : '−'}
    </span>
  )
}

/** The error ring: a 1.5px expense-ink line inside the window. */
export const READOUT_ERROR_RING = { boxShadow: 'var(--readout-shadow), inset 0 0 0 1.5px var(--readout-exp)' }

/**
 * DESIGN.md "AmountInput": the recessed window that shows the amount typed on
 * the keypad. It is an `<output>`, never a text field, so the phone's own
 * keyboard stays closed. The label row says "Amount" (or the error) on the
 * left and `context` on the right; empty text reads "Rp 0" in the muted ink.
 */
export function AmountReadout({
  text,
  currency,
  kind,
  context,
  error = null,
}: {
  /** Keypad text, e.g. "1250000,5". */
  text: string
  currency: string
  kind: AmountKind
  /** Right side of the label row: the wallet name, or "Pribadi → Sewa rumah" for a transfer (step 09). */
  context: string
  /** Replaces the "Amount" label and adds the expense-coloured ring. */
  error?: string | null
}) {
  const { m, intlLocale } = useI18n()
  const formatted = formatTypedAmount(text, currency, intlLocale)

  return (
    <div
      className="readout flex min-h-[86px] flex-col justify-between rounded-plate px-4 py-2.5 md:min-h-[112px]"
      style={error ? READOUT_ERROR_RING : undefined}
    >
      <div className="flex items-baseline justify-between gap-3 text-[13px] font-medium text-readout-muted">
        {error ? (
          <span role="alert" className="font-semibold text-[var(--readout-exp)]">
            {error}
          </span>
        ) : (
          <span>{m.entries.amount}</span>
        )}
        <span className="min-w-0 truncate">{context}</span>
      </div>
      <output
        aria-live="polite"
        aria-label={m.entries.amount}
        className={`flex items-center justify-end gap-1 leading-[1.05] font-medium tracking-[-0.02em] whitespace-nowrap ${
          text === '' ? 'text-readout-muted' : ''
        }`}
        style={{ fontSize: readoutFontSize(formatted) }}
      >
        <AmountSign kind={kind} />
        <span>{formatted}</span>
        <i
          aria-hidden="true"
          className="ml-[3px] block h-[0.82em] w-0.5 bg-readout-fg opacity-75 motion-safe:animate-caret"
        />
      </output>
    </div>
  )
}
