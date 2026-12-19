import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { ClockIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { useServices } from '#/lib/services'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { fromLocalInputValue, toLocalInputValue } from './occurred-at'

/**
 * Compact "When" control: shows "Now" with a "Change time" button that reveals
 * a `datetime-local` Input prefilled with the current local time. `value` stays
 * `undefined` until changed, so the repository stamps the save moment. With
 * `alwaysOpen` (edit mode) the input is always visible. Passing `maxIso`
 * restricts future dates natively via the `max` attribute.
 */
export function OccurredAtField({
  id,
  value,
  onChange,
  labelledBy,
  alwaysOpen = false,
  maxIso,
  invalid,
  describedBy,
  inputRef,
}: {
  id?: string
  value: string | undefined
  onChange: (iso: string | undefined) => void
  /** Id of the visible label ("When"). */
  labelledBy?: string
  alwaysOpen?: boolean
  /** Optional ISO-8601 upper bound passed as `max` to `<input type="datetime-local">`. */
  maxIso?: string
  invalid?: boolean
  describedBy?: string
  inputRef?: RefObject<HTMLInputElement | null>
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
      <div className="flex h-10 items-center justify-between gap-2 rounded-md border border-input bg-card px-2.5 md:h-9">
        <span className="text-sm font-medium text-foreground">{m.entries.now}</span>
        <Button
          ref={changeKey}
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setDraft(toLocalInputValue(new Date(now()).toISOString()))
            focusNext.current = 'input'
            setOpen(true)
          }}
          className="-mr-1.5 h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
        >
          <ClockIcon data-icon="inline-start" />
          {m.entries.changeTime}
        </Button>
      </div>
    )
  }

  return (
    <div className="flex min-w-0 items-center gap-2">
      <Input
        ref={(node) => {
          input.current = node
          if (inputRef) inputRef.current = node
        }}
        id={id}
        type="datetime-local"
        max={maxIso ? toLocalInputValue(maxIso) : undefined}
        aria-labelledby={labelledBy}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value)
          onChange(fromLocalInputValue(event.target.value) ?? undefined)
        }}
        className="flex-1 tabular-nums"
      />
      {!alwaysOpen && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            onChange(undefined)
            focusNext.current = 'change'
            setOpen(false)
          }}
          className="h-10 shrink-0 md:h-9"
        >
          {m.entries.useNow}
        </Button>
      )}
    </div>
  )
}
