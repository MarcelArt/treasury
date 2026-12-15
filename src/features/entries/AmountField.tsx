import { useId } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { formatAmountParts } from '#/lib/money/money'
import { AmountSign, READOUT_ERROR_RING } from './AmountReadout'
import type { AmountKind } from './AmountReadout'

/**
 * The amount as a text field styled as the readout window, for the tablet
 * detail pane (step 10), which is too narrow for the keypad. It takes the
 * amount as typed, group separators and all ("1.250.000,5");
 * `parseAmount` reads it.
 */
export function AmountField({
  text,
  onTextChange,
  currency,
  kind,
  context,
  error = null,
}: {
  text: string
  onTextChange: (text: string) => void
  currency: string
  kind: AmountKind
  /** Right side of the label row; the currency code when left out. */
  context?: string
  error?: string | null
}) {
  const { m, intlLocale } = useI18n()
  const inputId = useId()
  const errorId = useId()
  const symbol = formatAmountParts(100, currency, intlLocale).symbol.trim()

  return (
    <div
      className="readout flex min-h-[86px] flex-col justify-between rounded-plate px-4 py-2.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus md:min-h-[112px]"
      style={error ? READOUT_ERROR_RING : undefined}
    >
      <div className="flex items-baseline justify-between gap-3 text-[13px] font-medium text-readout-muted">
        <label htmlFor={inputId} className={error ? 'sr-only' : undefined}>
          {m.entries.amount}
        </label>
        {error && (
          <span id={errorId} role="alert" className="font-semibold text-[var(--readout-exp)]">
            {error}
          </span>
        )}
        <span className="min-w-0 truncate">{context ?? currency}</span>
      </div>
      <div className="flex items-center justify-end gap-1.5 text-[34px] leading-[1.1] font-medium tracking-[-0.02em]">
        <AmountSign kind={kind} />
        <span aria-hidden="true" className="text-[15px] font-semibold text-readout-muted">
          {symbol}
        </span>
        <input
          id={inputId}
          value={text}
          onChange={(event) => onTextChange(event.target.value)}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="w-full min-w-0 flex-1 bg-transparent text-right outline-none placeholder:text-readout-muted"
        />
      </div>
    </div>
  )
}
