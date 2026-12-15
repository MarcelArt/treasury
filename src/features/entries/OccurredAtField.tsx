import { useEffect, useRef, useState } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { useServices } from '#/lib/services'
import { Icon } from '#/features/ui/Icon'
import { fromLocalInputValue, toLocalInputValue } from './occurred-at'

/**
 * DESIGN.md "When": "Now" with a Change time key, which reveals a
 * `datetime-local` input prefilled with the current local time. `value` is
 * the stored time, or `undefined` for "the moment of saving"; it stays
 * `undefined` until the input is actually changed, so the repository stamps
 * the save moment (CONTEXT.md "Occurred at"). With `alwaysOpen` (edit mode)
 * the input is always shown.
 */
export function OccurredAtField({
  value,
  onChange,
  labelledBy,
  alwaysOpen = false,
}: {
  value: string | undefined
  onChange: (iso: string | undefined) => void
  /** Id of the visible label ("When"). */
  labelledBy: string
  alwaysOpen?: boolean
}) {
  const { m } = useI18n()
  const { now } = useServices()
  const [open, setOpen] = useState(alwaysOpen || value !== undefined)
  const [draft, setDraft] = useState(() => (value === undefined ? '' : toLocalInputValue(value)))
  const input = useRef<HTMLInputElement>(null)
  const changeKey = useRef<HTMLButtonElement>(null)
  // Where focus goes after opening or closing, so it is never dropped on the page.
  const focusNext = useRef<'input' | 'change' | null>(null)

  useEffect(() => {
    if (focusNext.current === 'input') input.current?.focus()
    if (focusNext.current === 'change') changeKey.current?.focus()
    focusNext.current = null
  }, [open])

  if (!open) {
    return (
      <>
        <span className="flex-1 text-[15px] font-semibold">{m.entries.now}</span>
        <button
          ref={changeKey}
          type="button"
          onClick={() => {
            setDraft(toLocalInputValue(new Date(now()).toISOString()))
            focusNext.current = 'input'
            setOpen(true)
          }}
          className="flex min-h-11 items-center gap-1.5 pr-0.5 pl-2 text-sm font-semibold whitespace-nowrap"
        >
          <Icon name="clock" size={18} className="text-fg-muted" />
          {m.entries.changeTime}
        </button>
      </>
    )
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 py-1.5">
      <span className="slot flex min-h-10 min-w-0 flex-1 items-center rounded-xl px-2.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
        <input
          ref={input}
          type="datetime-local"
          aria-labelledby={labelledBy}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value)
            onChange(fromLocalInputValue(event.target.value) ?? undefined)
          }}
          className="w-full min-w-0 bg-transparent text-[15px] font-medium outline-none"
        />
      </span>
      {!alwaysOpen && (
        <button
          type="button"
          onClick={() => {
            onChange(undefined)
            focusNext.current = 'change'
            setOpen(false)
          }}
          className="flex min-h-11 items-center px-1 text-sm font-semibold whitespace-nowrap"
        >
          {m.entries.useNow}
        </button>
      )}
    </div>
  )
}
