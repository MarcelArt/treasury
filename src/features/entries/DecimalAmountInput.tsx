import type { RefObject } from 'react'
import { InputGroup, InputGroupAddon, InputGroupInput } from '#/components/ui/input-group'

/**
 * Compact decimal money input built on shadcn `InputGroup`. Desktop keyboards
 * type directly and phones open their native decimal keypad (`inputMode="decimal"`).
 */
export function DecimalAmountInput({
  id,
  currency,
  value,
  onChange,
  invalid,
  describedBy,
  inputRef,
}: {
  id: string
  currency: string
  value: string
  onChange: (next: string) => void
  invalid?: boolean
  describedBy?: string
  inputRef?: RefObject<HTMLInputElement | null>
}) {
  return (
    <InputGroup>
      <InputGroupAddon className="font-semibold text-muted-foreground">{currency}</InputGroupAddon>
      <InputGroupInput
        ref={inputRef}
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="0"
        aria-required="true"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className="font-semibold tabular-nums"
      />
    </InputGroup>
  )
}
