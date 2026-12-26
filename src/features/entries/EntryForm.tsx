import { useId, useRef, useState } from 'react'
import type { Dispatch, FormEvent, RefObject, SetStateAction } from 'react'
import { AlertCircleIcon, CheckIcon, Trash2Icon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { useLedger } from '#/lib/db/ledger-context'
import type { Entry, EntryKind, Wallet } from '#/lib/ledger/types'
import { formatAmountForInput, parseAmount } from '#/lib/money/money'
import { deviceSettings } from '#/lib/settings/device-settings'
import { toast } from '#/features/feedback/toast-store'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '#/components/ui/field'
import { Input } from '#/components/ui/input'
import { DecimalAmountInput } from './DecimalAmountInput'
import { KindSwitch } from './KindSwitch'
import type { EntryFormKind } from './KindSwitch'
import { OccurredAtField } from './OccurredAtField'
import { TagInput } from './TagInput'

/** Shared fields carried across Expense / Income / Transfer inside `AddEntryOverlay`. */
export interface EntryDraft {
  amountText: string
  description: string
  tags: string[]
  occurredAt?: string
}

export const EMPTY_ENTRY_DRAFT: EntryDraft = {
  amountText: '',
  description: '',
  tags: [],
  occurredAt: undefined,
}

export const DESCRIPTION_MAX = 200
/** The character counter shows once the description passes this length. */
const COUNTER_FROM = 180

/**
 * Hundredths from the amount text, or null when it is not a positive amount.
 * A trailing decimal/group separator not yet followed by digits ("12,") is ignored.
 */
export function amountFromText(text: string, intlLocale: string): number | null {
  return parseAmount(text.replace(/[.,]$/, ''), intlLocale)
}

export type EntryFormProps = {
  /** Locked wallet for this entry; shown read-only with no wallet selector. */
  wallet: Wallet
  kind: EntryKind
  draft?: EntryDraft
  onDraftChange?: Dispatch<SetStateAction<EntryDraft>>
  onCancel: () => void
  onDone: () => void
  /** Shows Delete on the left of the footer (edit mode). */
  onDelete?: () => void
} & (
  | { entry?: undefined; onKindChange: (kind: EntryFormKind) => void }
  | { entry: Entry; onKindChange: (kind: EntryKind) => void }
)

/**
 * Compact wallet-scoped form for adding or editing a non-transfer entry
 * (expense or income). Always locks the wallet to `wallet` and uses a plain
 * decimal `InputGroup` instead of an in-app keypad.
 */
export function EntryForm(props: EntryFormProps) {
  const { wallet, entry, kind, draft, onDraftChange, onCancel, onDone, onDelete } = props
  const { m, intlLocale } = useI18n()
  const { repo } = useLedger()
  const amountId = useId()
  const amountErrorId = useId()
  const tagsId = useId()
  const tagsLabelId = useId()
  const whenId = useId()
  const whenLabelId = useId()
  const amountInput = useRef<HTMLInputElement>(null)
  const descriptionInput = useRef<HTMLInputElement>(null)
  const busy = useRef(false)

  const [localAmountText, setLocalAmountText] = useState(() =>
    entry ? formatAmountForInput(entry.amount, intlLocale) : (draft?.amountText ?? ''),
  )
  const [localTags, setLocalTags] = useState<string[]>(() => entry?.tags ?? draft?.tags ?? [])
  const [localOccurredAt, setLocalOccurredAt] = useState<string | undefined>(() => entry?.occurredAt ?? draft?.occurredAt)
  const [localDescription, setLocalDescription] = useState(entry?.description ?? draft?.description ?? '')
  const [amountError, setAmountError] = useState(false)
  const [descriptionError, setDescriptionError] = useState(false)
  const [failed, setFailed] = useState(false)

  const amountText = draft ? draft.amountText : localAmountText
  const tags = draft ? draft.tags : localTags
  const occurredAt = draft ? draft.occurredAt : localOccurredAt
  const description = draft ? draft.description : localDescription
  const amount = amountFromText(amountText, intlLocale)

  function changeAmount(next: string) {
    if (draft && onDraftChange) onDraftChange((prev) => ({ ...prev, amountText: next }))
    else setLocalAmountText(next)
    setAmountError(false)
  }

  function changeTags(next: string[]) {
    if (draft && onDraftChange) onDraftChange((prev) => ({ ...prev, tags: next }))
    else setLocalTags(next)
  }

  function changeOccurredAt(next: string | undefined) {
    if (draft && onDraftChange) onDraftChange((prev) => ({ ...prev, occurredAt: next }))
    else setLocalOccurredAt(next)
  }

  function changeDescription(next: string) {
    if (draft && onDraftChange) onDraftChange((prev) => ({ ...prev, description: next }))
    else setLocalDescription(next)
    setDescriptionError(false)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy.current) return
    const trimmed = description.trim()
    setAmountError(amount === null)
    setDescriptionError(trimmed === '')
    if (amount === null) {
      amountInput.current?.focus()
      return
    }
    if (trimmed === '') {
      descriptionInput.current?.focus()
      return
    }

    busy.current = true
    setFailed(false)
    try {
      const input = { kind, walletId: wallet.id, amount, description: trimmed, tags, occurredAt }
      if (entry) {
        await repo.updateEntry(entry.id, input)
      } else {
        await repo.addEntry(input)
        deviceSettings.update({ lastWalletId: wallet.id })
      }
      toast.show({ message: m.entries.saved })
      onDone()
    } catch {
      setFailed(true)
    } finally {
      busy.current = false
    }
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge variant="outline" className="max-w-full truncate">
          {wallet.name} ({wallet.currency})
        </Badge>
        <span className="text-xs text-muted-foreground">{m.entries.lockedToWallet}</span>
      </div>

      {props.entry ? (
        <KindSwitch allowTransfer={false} value={kind} onChange={props.onKindChange} />
      ) : (
        <KindSwitch value={kind} onChange={props.onKindChange} />
      )}

      <FieldGroup className="gap-3">
        <Field data-invalid={amountError || undefined}>
          <FieldLabel htmlFor={amountId}>{m.entries.amount}</FieldLabel>
          <DecimalAmountInput
            id={amountId}
            inputRef={amountInput}
            currency={wallet.currency}
            value={amountText}
            onChange={changeAmount}
            invalid={amountError}
            describedBy={amountError ? amountErrorId : undefined}
          />
          {amountError && <FieldError id={amountErrorId}>{m.entries.amountRequired}</FieldError>}
        </Field>

        <DescriptionField
          inputRef={descriptionInput}
          value={description}
          onChange={changeDescription}
          error={descriptionError}
        />

        <Field>
          <FieldLabel htmlFor={tagsId} id={tagsLabelId}>
            {m.entries.tags}
          </FieldLabel>
          <TagInput id={tagsId} value={tags} onChange={changeTags} labelledBy={tagsLabelId} />
        </Field>

        <Field>
          <FieldLabel htmlFor={whenId} id={whenLabelId}>
            {m.entries.when}
          </FieldLabel>
          <OccurredAtField
            id={whenId}
            value={occurredAt}
            onChange={changeOccurredAt}
            labelledBy={whenLabelId}
            alwaysOpen={entry !== undefined}
          />
        </Field>
      </FieldGroup>

      {failed && (
        <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-destructive">
          <AlertCircleIcon className="size-4 shrink-0" />
          {m.entries.saveFailed}
        </p>
      )}

      <EntryFormFooter onCancel={onCancel} onDelete={onDelete} />
    </form>
  )
}

/**
 * Shared Description field with validation and character counter past 180 chars.
 * With `required={false}` an empty field is allowed and `placeholder` names the
 * text saved in its place.
 */
export function DescriptionField({
  inputRef,
  value,
  onChange,
  error,
  placeholder,
  required = true,
}: {
  inputRef: RefObject<HTMLInputElement | null>
  value: string
  onChange: (value: string) => void
  error: boolean
  placeholder?: string
  required?: boolean
}) {
  const { m } = useI18n()
  const descriptionId = useId()
  const descriptionErrorId = useId()

  return (
    <Field data-invalid={error || undefined}>
      <div className="flex items-center justify-between gap-2">
        <FieldLabel htmlFor={descriptionId}>{m.entries.description}</FieldLabel>
        {value.length > COUNTER_FROM && (
          <span className="text-xs tabular-nums text-muted-foreground">{m.entries.descriptionCount(value.length)}</span>
        )}
      </div>
      <Input
        ref={inputRef}
        id={descriptionId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={DESCRIPTION_MAX}
        placeholder={placeholder ?? m.entries.descriptionPlaceholder}
        enterKeyHint="done"
        autoComplete="off"
        aria-required={required || undefined}
        aria-invalid={error || undefined}
        aria-describedby={error ? descriptionErrorId : undefined}
      />
      {error && <FieldError id={descriptionErrorId}>{m.entries.descriptionRequired}</FieldError>}
    </Field>
  )
}

/** Shared compact overlay footer: destructive Delete on left when editing, Cancel + primary Save on right. */
export function EntryFormFooter({
  onCancel,
  onDelete,
  saveDisabled = false,
}: {
  onCancel: () => void
  onDelete?: () => void
  saveDisabled?: boolean
}) {
  const { m } = useI18n()
  return (
    <div className="flex items-center justify-between gap-2 pt-1">
      {onDelete ? (
        <Button type="button" variant="destructive" onClick={onDelete}>
          <Trash2Icon data-icon="inline-start" />
          {m.common.delete}
        </Button>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {m.common.cancel}
        </Button>
        <Button type="submit" disabled={saveDisabled}>
          <CheckIcon data-icon="inline-start" />
          {m.common.save}
        </Button>
      </div>
    </div>
  )
}
