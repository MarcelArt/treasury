import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { Dispatch, FormEvent, ReactNode, SetStateAction } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertCircleIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { useTransferPair } from '#/lib/db/hooks'
import { useLedger } from '#/lib/db/ledger-context'
import type { Entry, Wallet } from '#/lib/ledger/types'
import { formatAmountForInput } from '#/lib/money/money'
import { deviceSettings } from '#/lib/settings/device-settings'
import { toast } from '#/features/feedback/toast-store'
import { Badge } from '#/components/ui/badge'
import { Field, FieldError, FieldGroup, FieldLabel } from '#/components/ui/field'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '#/components/ui/select'
import { DecimalAmountInput } from '#/features/entries/DecimalAmountInput'
import { DescriptionField, EntryFormFooter, amountFromText } from '#/features/entries/EntryForm'
import type { EntryDraft } from '#/features/entries/EntryForm'
import { KindSwitch } from '#/features/entries/KindSwitch'
import type { EntryFormKind } from '#/features/entries/KindSwitch'
import { OccurredAtField } from '#/features/entries/OccurredAtField'
import { TagInput } from '#/features/entries/TagInput'

export type TransferFormProps =
  | {
      mode: 'add'
      wallets: readonly Wallet[]
      fromWalletId: string
      onKindChange: (kind: EntryFormKind) => void
      draft?: EntryDraft
      onDraftChange?: Dispatch<SetStateAction<EntryDraft>>
      onCancel: () => void
      onDone: () => void
    }
  | {
      mode: 'edit'
      transferId: string
      /** Optional pre-loaded transfer pair to avoid a second async load inside overlays. */
      pair?: { expense: Entry; income: Entry } | null
      wallets: readonly Wallet[]
      onCancel: () => void
      onDone: () => void
      onDelete: () => void
      onMissing?: () => ReactNode
    }

/**
 * Add or edit a transfer between two wallets that share a currency (ADR-0004).
 * In `add` mode, `From` is locked to the selected wallet (`fromWalletId`) and
 * only same-currency active destination wallets are offered in `To`.
 * In `edit` mode, both linked halves are loaded via `useTransferPair` and the
 * same-currency `From`/`To` pair, amount, description, tags, and time are editable.
 */
export function TransferForm(props: TransferFormProps) {
  if (props.mode === 'add') {
    return (
      <TransferFormBody
        mode="add"
        wallets={props.wallets}
        initialFromWalletId={props.fromWalletId}
        onKindChange={props.onKindChange}
        draft={props.draft}
        onDraftChange={props.onDraftChange}
        onCancel={props.onCancel}
        onDone={props.onDone}
      />
    )
  }

  return <EditTransferLoader {...props} />
}

function EditTransferLoader({
  transferId,
  pair: providedPair,
  wallets,
  onCancel,
  onDone,
  onDelete,
  onMissing,
}: Extract<TransferFormProps, { mode: 'edit' }>) {
  const loadedPair = useTransferPair(providedPair === undefined ? transferId : null)
  const pair = providedPair !== undefined ? providedPair : loadedPair
  if (pair === undefined) return null

  const hasWallets =
    pair !== null &&
    wallets.some((w) => w.id === pair.expense.walletId) &&
    wallets.some((w) => w.id === pair.income.walletId)

  if (!pair || !hasWallets) return onMissing ? <>{onMissing()}</> : null

  return (
    <TransferFormBody
      key={transferId}
      mode="edit"
      transferId={transferId}
      pair={pair}
      wallets={wallets}
      onCancel={onCancel}
      onDone={onDone}
      onDelete={onDelete}
    />
  )
}

type BodyProps = {
  wallets: readonly Wallet[]
  onCancel: () => void
  onDone: () => void
} & (
  | {
      mode: 'add'
      initialFromWalletId: string
      onKindChange: (kind: EntryFormKind) => void
      draft?: EntryDraft
      onDraftChange?: Dispatch<SetStateAction<EntryDraft>>
    }
  | {
      mode: 'edit'
      transferId: string
      pair: { expense: Entry; income: Entry }
      onDelete: () => void
    }
)

function TransferFormBody(props: BodyProps) {
  const { wallets, onCancel, onDone } = props
  const { m, intlLocale } = useI18n()
  const { repo } = useLedger()
  const amountId = useId()
  const amountErrorId = useId()
  const fromId = useId()
  const toId = useId()
  const tagsId = useId()
  const tagsLabelId = useId()
  const whenId = useId()
  const whenLabelId = useId()
  const amountInput = useRef<HTMLInputElement>(null)
  const descriptionInput = useRef<HTMLInputElement>(null)
  const busy = useRef(false)

  const initialFromId = props.mode === 'edit' ? props.pair.expense.walletId : props.initialFromWalletId
  const originalToId = props.mode === 'edit' ? props.pair.income.walletId : undefined
  const draft = props.mode === 'add' ? props.draft : undefined
  const onDraftChange = props.mode === 'add' ? props.onDraftChange : undefined

  const [selectedFromId, setSelectedFromId] = useState(initialFromId)
  const fromWalletId = props.mode === 'add' ? initialFromId : selectedFromId
  const initialFromWallet = wallets.find((w) => w.id === initialFromId)
  const fromWallet = wallets.find((w) => w.id === fromWalletId) ?? initialFromWallet
  const fromCurrency = fromWallet?.currency ?? 'XXX'

  const fromOptions = useMemo(
    () =>
      wallets.filter(
        (w) => (!w.archived || w.id === initialFromId) && w.currency === (initialFromWallet?.currency ?? fromCurrency),
      ),
    [wallets, initialFromId, initialFromWallet?.currency, fromCurrency],
  )

  const toOptions = useMemo(
    () =>
      wallets.filter(
        (w) => (!w.archived || w.id === originalToId) && w.currency === fromCurrency && w.id !== fromWalletId,
      ),
    [wallets, originalToId, fromCurrency, fromWalletId],
  )

  const [toWalletId, setToWalletId] = useState(() =>
    props.mode === 'edit' ? props.pair.income.walletId : (toOptions[0]?.id ?? ''),
  )

  useEffect(() => {
    setToWalletId((current) => {
      const chosen = wallets.find((w) => w.id === current)
      if (
        chosen &&
        chosen.currency === fromCurrency &&
        chosen.id !== fromWalletId &&
        (!chosen.archived || chosen.id === originalToId)
      ) {
        return current
      }
      return toOptions[0]?.id ?? ''
    })
  }, [fromCurrency, fromWalletId, wallets, originalToId, toOptions])

  const toWallet = toOptions.find((w) => w.id === toWalletId) ?? toOptions[0]

  const [localAmountText, setLocalAmountText] = useState(() =>
    props.mode === 'edit' ? formatAmountForInput(props.pair.expense.amount, intlLocale) : (draft?.amountText ?? ''),
  )
  const [localTags, setLocalTags] = useState<string[]>(() =>
    props.mode === 'edit' ? props.pair.expense.tags : (draft?.tags ?? []),
  )
  const [localOccurredAt, setLocalOccurredAt] = useState<string | undefined>(() =>
    props.mode === 'edit' ? props.pair.expense.occurredAt : draft?.occurredAt,
  )
  const [localDescription, setLocalDescription] = useState(() =>
    props.mode === 'edit' ? props.pair.expense.description : (draft?.description ?? ''),
  )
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

  function handleFromWalletChange(nextFromId: string) {
    if (nextFromId === toWalletId) {
      setToWalletId(fromWalletId)
    }
    setSelectedFromId(nextFromId)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy.current || !toWallet) return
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
      const input = {
        fromWalletId,
        toWalletId: toWallet.id,
        amount,
        description: trimmed,
        tags,
        occurredAt,
      }
      if (props.mode === 'edit') {
        await repo.updateTransfer(props.transferId, input)
      } else {
        await repo.addTransfer(input)
        deviceSettings.update({ lastWalletId: fromWalletId })
      }
      toast.show({ message: m.transfers.saved })
      onDone()
    } catch {
      setFailed(true)
    } finally {
      busy.current = false
    }
  }

  const canSave = toWallet !== undefined

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
      {props.mode === 'add' && <KindSwitch value="transfer" onChange={props.onKindChange} />}

      <FieldGroup className="gap-3">
        <Field>
          <FieldLabel htmlFor={props.mode === 'edit' ? fromId : undefined}>{m.transfers.from}</FieldLabel>
          {props.mode === 'add' ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="outline" className="max-w-full truncate">
                {fromWallet ? `${fromWallet.name} (${fromWallet.currency})` : fromCurrency}
              </Badge>
              <span className="text-xs text-muted-foreground">{m.entries.lockedToWallet}</span>
            </div>
          ) : (
            <Select value={fromWalletId} onValueChange={handleFromWalletChange}>
              <SelectTrigger id={fromId} aria-label={m.transfers.from} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {fromOptions.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name} ({w.currency})
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          )}
        </Field>

        <Field>
          <FieldLabel htmlFor={toWallet ? toId : undefined}>{m.transfers.to}</FieldLabel>
          {toWallet ? (
            <Select value={toWallet.id} onValueChange={setToWalletId}>
              <SelectTrigger id={toId} aria-label={m.transfers.to} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {toOptions.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name} ({w.currency})
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          ) : (
            <p className="text-xs text-muted-foreground">
              <Link to="/wallets" className="underline underline-offset-4 hover:text-foreground">
                {m.transfers.noDestination(fromCurrency)}
              </Link>
            </p>
          )}
        </Field>

        <Field data-invalid={amountError || undefined}>
          <FieldLabel htmlFor={amountId}>{m.entries.amount}</FieldLabel>
          <DecimalAmountInput
            id={amountId}
            inputRef={amountInput}
            currency={fromCurrency}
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
            alwaysOpen={props.mode === 'edit'}
          />
        </Field>
      </FieldGroup>

      {failed && (
        <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-destructive">
          <AlertCircleIcon className="size-4 shrink-0" />
          {m.transfers.saveFailed}
        </p>
      )}

      <EntryFormFooter
        onCancel={onCancel}
        onDelete={props.mode === 'edit' ? props.onDelete : undefined}
        saveDisabled={!canSave}
      />
    </form>
  )
}
