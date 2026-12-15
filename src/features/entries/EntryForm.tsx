import { useId, useRef, useState } from 'react'
import type { Dispatch, FormEvent, ReactNode, RefObject, SetStateAction } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { useLedger } from '#/lib/db/ledger-context'
import type { Entry, EntryKind, Wallet } from '#/lib/ledger/types'
import { formatAmountForInput, parseAmount } from '#/lib/money/money'
import { deviceSettings } from '#/lib/settings/device-settings'
import { toast } from '#/features/feedback/toast-store'
import { Icon } from '#/features/ui/Icon'
import { AmountField } from './AmountField'
import { AmountReadout } from './AmountReadout'
import { Keypad } from './Keypad'
import { applyKey, decimalChar } from './keypad-text'
import { KindSwitch } from './KindSwitch'
import type { EntryFormKind } from './KindSwitch'
import { OccurredAtField } from './OccurredAtField'
import { TagInput } from './TagInput'
import { WalletSelect } from './WalletSelect'

export type AmountMode = 'keypad' | 'field'

/** Shared fields carried across Expense / Income / Transfer on the Add screen. */
export interface EntryDraft {
  amountText: string
  description: string
  tags: string[]
}

export const EMPTY_ENTRY_DRAFT: EntryDraft = {
  amountText: '',
  description: '',
  tags: [],
}

export const DESCRIPTION_MAX = 200
/** The character counter shows once the description passes this length. */
const COUNTER_FROM = 180

/**
 * Hundredths from the amount text, or null when it is not a positive amount.
 * A separator typed but not yet followed by digits ("12,") is ignored.
 */
export function amountFromText(text: string, intlLocale: string): number | null {
  return parseAmount(text.replace(/[.,]$/, ''), intlLocale)
}

/**
 * DESIGN.md "Add / edit entry screen". On a phone a full-screen calculator:
 * the top bar, the amount readout, the kind switch, the Wallet, Tags and
 * When rows, then the description pinned just above the keypad, so amount →
 * description → Save sits in the lower two thirds. Tablets keep that
 * stack, 520px wide beside the side nav, until 1024px, where the form moves
 * to the left of the keypad (at 768px the side nav leaves too little room
 * for both columns).
 *
 * Without `entry` it adds an entry; with it, it edits that entry. The kind
 * is controlled (the route's search parameter when adding). Nothing is
 * focused on mount, so a phone never opens its own keyboard over the keypad.
 */
export function EntryForm(
  props: {
    /** Every wallet, archived ones included; the screen has loaded them. */
    wallets: readonly Wallet[]
    kind: EntryKind
    /** The wallet chosen at first. */
    walletId: string
    /** Only wallets in this currency are offered (an edited entry keeps its currency). */
    currency?: string
    amountMode?: AmountMode
    draft?: EntryDraft
    onDraftChange?: Dispatch<SetStateAction<EntryDraft>>
    /** The × key. */
    onClose: () => void
    /** After a successful save. */
    onDone: () => void
    /** Shows Delete in the top bar (edit mode). */
    onDelete?: () => void
  } & (
    | { entry?: undefined; onKindChange: (kind: EntryFormKind) => void }
    | { entry: Entry; onKindChange: (kind: EntryKind) => void }
  ),
) {
  const {
    wallets,
    entry,
    kind,
    walletId: initialWalletId,
    currency,
    amountMode = 'keypad',
    draft,
    onDraftChange,
    onClose,
    onDone,
    onDelete,
  } = props
  const { m, intlLocale } = useI18n()
  const { repo } = useLedger()
  const titleId = useId()
  const walletLabelId = useId()
  const tagsLabelId = useId()
  const whenLabelId = useId()
  const descriptionInput = useRef<HTMLInputElement>(null)
  const busy = useRef(false)

  const [localAmountText, setLocalAmountText] = useState(() =>
    entry ? formatAmountForInput(entry.amount, intlLocale) : (draft?.amountText ?? ''),
  )
  const [walletId, setWalletId] = useState(initialWalletId)
  const [localTags, setLocalTags] = useState<string[]>(() => entry?.tags ?? draft?.tags ?? [])
  const [occurredAt, setOccurredAt] = useState<string | undefined>(entry?.occurredAt)
  const [localDescription, setLocalDescription] = useState(entry?.description ?? draft?.description ?? '')
  const [amountError, setAmountError] = useState(false)
  const [descriptionError, setDescriptionError] = useState(false)
  const [failed, setFailed] = useState(false)

  const amountText = draft ? draft.amountText : localAmountText
  const tags = draft ? draft.tags : localTags
  const description = draft ? draft.description : localDescription

  // The screen passes a wallet that exists; `find` only misses if it was removed meanwhile.
  const wallet = wallets.find((w) => w.id === walletId) ?? wallets.find((w) => w.id === initialWalletId)
  const walletCurrency = wallet?.currency ?? currency ?? 'XXX'
  const amount = amountFromText(amountText, intlLocale)

  function changeAmount(next: string | ((text: string) => string)) {
    if (draft && onDraftChange) {
      onDraftChange((prev) => ({
        ...prev,
        amountText: typeof next === 'function' ? next(prev.amountText) : next,
      }))
    } else {
      setLocalAmountText(next)
    }
    setAmountError(false)
  }

  function changeTags(next: string[]) {
    if (draft && onDraftChange) onDraftChange((prev) => ({ ...prev, tags: next }))
    else setLocalTags(next)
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
      // Close the phone's keyboard, so the keypad is in view to fix the amount.
      if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
      return
    }
    if (trimmed === '') {
      descriptionInput.current?.focus()
      return
    }

    busy.current = true
    setFailed(false)
    try {
      const input = { kind, walletId, amount, description: trimmed, tags, occurredAt }
      if (entry) {
        await repo.updateEntry(entry.id, input)
      } else {
        await repo.addEntry(input)
        deviceSettings.update({ lastWalletId: walletId })
      }
      toast.show({ message: m.entries.saved })
      onDone()
    } catch {
      setFailed(true)
    } finally {
      busy.current = false
    }
  }

  const amountErrorText = amountError ? m.entries.amountRequired : null

  return (
    <form
      noValidate
      onSubmit={(event) => void submit(event)}
      aria-labelledby={titleId}
      className={
        amountMode === 'keypad'
          ? 'flex min-h-dvh flex-col pt-[var(--sa-top)] pb-[calc(10px+var(--sa-bottom))] md:max-w-[520px] md:px-6 md:pt-[calc(18px+var(--sa-top))] md:pb-6 lg:grid lg:min-h-0 lg:max-w-[920px] lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-x-7 lg:px-7 lg:pb-8'
          : 'flex min-h-full flex-col pt-[var(--sa-top)] pb-[calc(18px+var(--sa-bottom))] md:max-w-[520px] md:px-[22px] md:pt-[calc(14px+var(--sa-top))] md:pb-6'
      }
    >
      <TopBar titleId={titleId} title={entry ? m.entries.editTitle : m.entries.addTitle} onClose={onClose} onDelete={onDelete} />

      <div className="mx-4 mt-0.5 md:mx-0 lg:col-start-1">
        {amountMode === 'keypad' ? (
          <AmountReadout
            text={amountText}
            currency={walletCurrency}
            kind={kind}
            context={wallet?.name ?? ''}
            error={amountErrorText}
          />
        ) : (
          <AmountField
            text={amountText}
            onTextChange={changeAmount}
            currency={walletCurrency}
            kind={kind}
            context={wallet?.name}
            error={amountErrorText}
          />
        )}
      </div>

      <div className="mx-4 mt-2 md:mx-0 md:mt-3 lg:col-start-1">
        {props.entry ? (
          <KindSwitch allowTransfer={false} value={kind} onChange={props.onKindChange} />
        ) : (
          <KindSwitch value={kind} onChange={props.onKindChange} />
        )}
      </div>

      <div className="mx-4 mt-1.5 border-t border-border md:mx-0 md:mt-2.5 lg:col-start-1">
        <FormRow labelId={walletLabelId} label={m.entries.wallet}>
          <WalletSelect wallets={wallets} value={walletId} onChange={setWalletId} currency={currency} labelledBy={walletLabelId} />
        </FormRow>
        <FormRow labelId={tagsLabelId} label={m.entries.tags}>
          <TagInput value={tags} onChange={changeTags} labelledBy={tagsLabelId} />
        </FormRow>
        <FormRow labelId={whenLabelId} label={m.entries.when}>
          <OccurredAtField value={occurredAt} onChange={setOccurredAt} labelledBy={whenLabelId} alwaysOpen={entry !== undefined} />
        </FormRow>
      </div>

      {/* Pinned to the bottom, above the keypad; from 1024px in keypad mode its children join the two-column grid. */}
      <div className={amountMode === 'keypad' ? 'mt-auto pt-3 lg:contents' : 'mt-auto pt-3'}>
        {failed && (
          <p role="alert" className="mx-4 mb-2 flex items-start gap-2 text-[15px] font-semibold text-expense md:mx-0 lg:col-start-1 lg:mt-3 lg:mb-0">
            <Icon name="alert" size={18} strokeWidth={2} className="mt-0.5" />
            {m.entries.saveFailed}
          </p>
        )}

        <DescriptionField
          inputRef={descriptionInput}
          value={description}
          onChange={changeDescription}
          error={descriptionError}
        />

        {amountMode === 'keypad' ? (
          <div className="mx-4 mt-2.5 md:mx-0 md:mt-3.5 lg:col-start-2 lg:row-span-5 lg:row-start-2 lg:mt-1">
            <Keypad
              decimal={decimalChar(intlLocale)}
              onKey={(key) => changeAmount((text) => applyKey(text, key, decimalChar(intlLocale)))}
              saveLabel={m.common.save}
            />
          </div>
        ) : (
          <button
            type="submit"
            className="commit mx-4 mt-[18px] flex min-h-[52px] w-[calc(100%-32px)] items-center justify-center gap-2 rounded-pill text-base font-bold md:mx-0 md:w-full"
          >
            <Icon name="check" size={20} strokeWidth={2.25} />
            {m.common.save}
          </button>
        )}
      </div>
    </form>
  )
}

/** The description slot pinned above the keypad, with a counter past 180 characters. */
export function DescriptionField({
  inputRef,
  value,
  onChange,
  error,
}: {
  inputRef: RefObject<HTMLInputElement | null>
  value: string
  onChange: (value: string) => void
  error: boolean
}) {
  const { m } = useI18n()
  const descriptionId = useId()
  const descriptionErrorId = useId()

  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className="slot mx-4 block min-h-[54px] cursor-text rounded-tile px-3.5 pt-[7px] pb-1 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus md:mx-0 lg:col-start-1 lg:mt-3.5"
      style={error ? { boxShadow: 'var(--slot-shadow), inset 0 0 0 1.5px var(--color-expense)' } : undefined}
    >
      <span className="flex justify-between gap-3 text-[13px] leading-4 font-medium text-fg-muted">
        <label htmlFor={descriptionId}>{m.entries.description}</label>
        {error ? (
          <span id={descriptionErrorId} className="font-semibold text-expense">
            {m.entries.descriptionRequired}
          </span>
        ) : (
          value.length > COUNTER_FROM && <span>{m.entries.descriptionCount(value.length)}</span>
        )}
      </span>
      <input
        ref={inputRef}
        id={descriptionId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={DESCRIPTION_MAX}
        placeholder={m.entries.descriptionPlaceholder}
        enterKeyHint="done"
        autoComplete="off"
        aria-required="true"
        aria-invalid={error || undefined}
        aria-describedby={error ? descriptionErrorId : undefined}
        className="block w-full bg-transparent p-0 text-base leading-6 font-semibold outline-none placeholder:font-medium placeholder:text-fg-muted"
      />
    </div>
  )
}

/** × on the left, the title, and Delete on the right when editing. */
export function TopBar({
  titleId,
  title,
  onClose,
  onDelete,
}: {
  titleId: string
  title: string
  onClose: () => void
  onDelete?: () => void
}) {
  const { m } = useI18n()
  return (
    <div className="flex h-12 flex-none items-center justify-between gap-2 px-2.5 lg:col-span-2 md:mb-1.5 md:h-auto md:justify-start md:gap-3 md:px-0">
      <button type="button" aria-label={m.common.close} onClick={onClose} className="key grid size-11 flex-none place-items-center rounded-full">
        <Icon name="x" size={20} strokeWidth={2} />
      </button>
      <h1 id={titleId} className="min-w-0 truncate text-[17px] font-bold md:text-[26px] md:tracking-[-0.01em]">
        {title}
      </h1>
      {onDelete ? (
        <button
          type="button"
          aria-label={m.common.delete}
          onClick={onDelete}
          className="grid size-11 flex-none place-items-center rounded-full text-expense md:ml-auto"
        >
          <Icon name="trash" />
        </button>
      ) : (
        <span aria-hidden="true" className="size-11 flex-none md:hidden" />
      )}
    </div>
  )
}

/** A compact row: a 64px muted label, then the value. */
export function FormRow({ labelId, label, children }: { labelId: string; label: string; children: ReactNode }) {
  return (
    <div className="relative flex min-h-11 items-center gap-1.5 border-b border-border">
      <span id={labelId} className="w-16 flex-none text-[13px] font-medium text-fg-muted">
        {label}
      </span>
      {children}
    </div>
  )
}
