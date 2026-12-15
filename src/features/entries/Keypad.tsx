import { useEffect, useEffectEvent } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { Icon } from '#/features/ui/Icon'
import type { KeypadKey } from './keypad-text'

const DIGIT_ROWS: KeypadKey[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'decimal']

const ROUND_KEY =
  'grid aspect-square w-full max-w-[68px] place-items-center rounded-full leading-none md:max-w-[72px]'

/** The keypad key for a hardware key press, or null when the keypad ignores it. */
function keyFromKeyboard(event: KeyboardEvent): KeypadKey | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null
  if (/^[0-9]$/.test(event.key)) return event.key as KeypadKey
  if (event.key === 'Backspace') return 'backspace'
  if (event.key === ',' || event.key === '.') return 'decimal'
  return null
}

/** Typing into a text field, a select or editable content never edits the amount. */
function isTextTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])') !== null
}

/**
 * DESIGN.md "Keypad": a 4×4 grid of round keys, `1 2 3 ⌫ / 4 5 6 / 7 8 9 /
 * 000 0 ,`, with the tall mustard Save key down rows 2–4 of the last column.
 * Save is the form's submit button; every other key is `type="button"`.
 * Hardware keyboards type too: digits, Backspace, and `,` or `.` for the
 * decimal, unless focus is in a text field.
 */
export function Keypad({
  decimal,
  onKey,
  saveLabel,
  saveDisabled = false,
}: {
  /** The language's decimal separator, shown on its key. */
  decimal: string
  onKey: (key: KeypadKey) => void
  saveLabel: string
  saveDisabled?: boolean
}) {
  const { m } = useI18n()

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || isTextTarget(event.target)) return
    const key = keyFromKeyboard(event)
    if (key === null) return
    event.preventDefault()
    onKey(key)
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  return (
    <div
      role="group"
      aria-label={m.entries.keypad}
      className="grid grid-cols-4 justify-items-center gap-x-3 gap-y-2.5 md:gap-x-3.5 md:gap-y-3"
    >
      {DIGIT_ROWS.map((key) => (
        <button
          key={key}
          type="button"
          aria-label={key === 'decimal' ? m.entries.decimalSeparator : undefined}
          onClick={() => onKey(key)}
          className={`pad-key ${ROUND_KEY} ${
            key === '000'
              ? 'text-[22px] font-medium tracking-[0.02em]'
              : key === 'decimal'
                ? 'pb-2.5 text-[38px] font-semibold'
                : 'text-[28px] font-medium'
          }`}
        >
          {key === 'decimal' ? decimal : key}
        </button>
      ))}
      <button
        type="button"
        aria-label={m.entries.backspace}
        onClick={() => onKey('backspace')}
        className={`pad-key-fn ${ROUND_KEY} col-start-4 row-start-1`}
      >
        <Icon name="backspace" size={28} />
      </button>
      <button
        type="submit"
        disabled={saveDisabled}
        className={`${saveDisabled ? 'unavailable' : 'commit'} col-start-4 row-span-3 row-start-2 flex size-full flex-col items-center justify-center gap-2 rounded-[40px]`}
      >
        <Icon name="check" size={26} strokeWidth={2.25} />
        <span className="text-[17px] font-bold tracking-[0.01em]">{saveLabel}</span>
      </button>
    </div>
  )
}
