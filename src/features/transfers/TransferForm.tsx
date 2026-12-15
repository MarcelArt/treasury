import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { Dispatch, FormEvent, ReactNode, SetStateAction } from 'react'
import { Link } from '@tanstack/react-router'
import { useI18n } from '#/lib/i18n/i18n'
import { useTransferPair } from '#/lib/db/hooks'
import { useLedger } from '#/lib/db/ledger-context'
import type { Entry, Wallet } from '#/lib/ledger/types'
import { formatAmountForInput } from '#/lib/money/money'
import { deviceSettings } from '#/lib/settings/device-settings'
import { toast } from '#/features/feedback/toast-store'
import { AmountField } from '#/features/entries/AmountField'
import { AmountReadout } from '#/features/entries/AmountReadout'
import { DescriptionField, FormRow, TopBar, amountFromText } from '#/features/entries/EntryForm'
import type { AmountMode, EntryDraft } from '#/features/entries/EntryForm'
import { Keypad } from '#/features/entries/Keypad'
import { applyKey, decimalChar } from '#/features/entries/keypad-text'
import { KindSwitch } from '#/features/entries/KindSwitch'
import type { EntryFormKind } from '#/features/entries/KindSwitch'
import { OccurredAtField } from '#/features/entries/OccurredAtField'
import { TagInput } from '#/features/entries/TagInput'
import { WalletSelect } from '#/features/entries/WalletSelect'
import { Icon } from '#/features/ui/Icon'

export type TransferFormProps =
  | {
      mode: 'add'
      wallets: readonly Wallet[]
      fromWalletId: string
      onKindChange: (kind: EntryFormKind) => void
      draft?: EntryDraft
      onDraftChange?: Dispatch<SetStateAction<EntryDraft>>
      amountMode?: AmountMode
      onClose: () => void
      onDone: () => void
    }
  | {
      mode: 'edit'
      transferId: string
      wallets: readonly Wallet[]
      amountMode?: AmountMode
      onClose: () => void
      onDone: () => void
      onDelete: () => void
      onMissing?: () => ReactNode
    }

/**
 * Add or edit a transfer between two wallets that share a currency (ADR-0004).
 * In edit mode it loads both halves via `useTransferPair(transferId)` and
 * hides the kind switch, because a transfer cannot turn into a single entry.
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
        amountMode={props.amountMode}
        onClose={props.onClose}
        onDone={props.onDone}
      />
    )
  }

  return <EditTransferLoader {...props} />
}

function EditTransferLoader({
  transferId,
  wallets,
  amountMode,
  onClose,
  onDone,
  onDelete,
  onMissing,
}: Extract<TransferFormProps, { mode: 'edit' }>) {
  const pair = useTransferPair(transferId)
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
      amountMode={amountMode}
      onClose={onClose}
      onDone={onDone}
      onDelete={onDelete}
    />
  )
}

type BodyProps = {
  wallets: readonly Wallet[]
  amountMode?: AmountMode
  onClose: () => void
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
  const { wallets, amountMode = 'keypad', onClose, onDone } = props
  const { m, intlLocale } = useI18n()
  const { repo } = useLedger()
  const titleId = useId()
  const fromLabelId = useId()
  const toLabelId = useId()
  const tagsLabelId = useId()
  const whenLabelId = useId()
  const descriptionInput = useRef<HTMLInputElement>(null)
  const busy = useRef(false)

  const initialFromId = props.mode === 'edit' ? props.pair.expense.walletId : props.initialFromWalletId
  const originalToId = props.mode === 'edit' ? props.pair.income.walletId : undefined
  const draft = props.mode === 'add' ? props.draft : undefined
  const onDraftChange = props.mode === 'add' ? props.onDraftChange : undefined

  const [fromWalletId, setFromWalletId] = useState(initialFromId)
  const fromWallet = wallets.find((w) => w.id === fromWalletId) ?? wallets.find((w) => w.id === initialFromId)
  const fromCurrency = fromWallet?.currency ?? 'XXX'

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

  // Clear a To wallet whose currency no longer matches when From's currency changes,
  // or re-pick when From takes To's slot.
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
  const [occurredAt, setOccurredAt] = useState<string | undefined>(
    props.mode === 'edit' ? props.pair.expense.occurredAt : undefined,
  )
  const [localDescription, setLocalDescription] = useState(() =>
    props.mode === 'edit' ? props.pair.expense.description : (draft?.description ?? ''),
  )
  const [amountError, setAmountError] = useState(false)
  const [descriptionError, setDescriptionError] = useState(false)
  const [failed, setFailed] = useState(false)

  const amountText = draft ? draft.amountText : localAmountText
  const tags = draft ? draft.tags : localTags
  const description = draft ? draft.description : localDescription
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
    if (busy.current || !toWallet) return
    const trimmed = description.trim()
    setAmountError(amount === null)
    setDescriptionError(trimmed === '')
    if (amount === null) {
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

  const amountErrorText = amountError ? m.entries.amountRequired : null
  const context = fromWallet && toWallet ? `${fromWallet.name} → ${toWallet.name}` : (fromWallet?.name ?? '')
  const canSave = toWallet !== undefined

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
      <TopBar
        titleId={titleId}
        title={props.mode === 'edit' ? m.transfers.editTitle : m.entries.addTitle}
        onClose={onClose}
        onDelete={props.mode === 'edit' ? props.onDelete : undefined}
      />

      <div className="mx-4 mt-0.5 md:mx-0 lg:col-start-1">
        {amountMode === 'keypad' ? (
          <AmountReadout
            text={amountText}
            currency={fromCurrency}
            kind="transfer"
            context={context}
            error={amountErrorText}
          />
        ) : (
          <AmountField
            text={amountText}
            onTextChange={changeAmount}
            currency={fromCurrency}
            kind="transfer"
            context={context}
            error={amountErrorText}
          />
        )}
      </div>

      {props.mode === 'add' && (
        <div className="mx-4 mt-2 md:mx-0 md:mt-3 lg:col-start-1">
          <KindSwitch value="transfer" onChange={props.onKindChange} />
        </div>
      )}

      <div className="mx-4 mt-1.5 border-t border-border md:mx-0 md:mt-2.5 lg:col-start-1">
        <FormRow labelId={fromLabelId} label={m.transfers.from}>
          <WalletSelect wallets={wallets} value={fromWalletId} onChange={setFromWalletId} labelledBy={fromLabelId} />
        </FormRow>
        <FormRow labelId={toLabelId} label={m.transfers.to}>
          {toWallet ? (
            <WalletSelect
              wallets={wallets}
              value={toWallet.id}
              onChange={setToWalletId}
              currency={fromCurrency}
              exclude={[fromWalletId]}
              labelledBy={toLabelId}
            />
          ) : (
            <Link
              to="/wallets"
              className="min-w-0 flex-1 py-2.5 text-sm font-medium text-fg-muted underline decoration-border underline-offset-3"
            >
              {m.transfers.noDestination(fromCurrency)}
            </Link>
          )}
        </FormRow>
        <FormRow labelId={tagsLabelId} label={m.entries.tags}>
          <TagInput value={tags} onChange={changeTags} labelledBy={tagsLabelId} />
        </FormRow>
        <FormRow labelId={whenLabelId} label={m.entries.when}>
          <OccurredAtField
            value={occurredAt}
            onChange={setOccurredAt}
            labelledBy={whenLabelId}
            alwaysOpen={props.mode === 'edit'}
          />
        </FormRow>
      </div>

      <div className={amountMode === 'keypad' ? 'mt-auto pt-3 lg:contents' : 'mt-auto pt-3'}>
        {failed && (
          <p role="alert" className="mx-4 mb-2 flex items-start gap-2 text-[15px] font-semibold text-expense md:mx-0 lg:col-start-1 lg:mt-3 lg:mb-0">
            <Icon name="alert" size={18} strokeWidth={2} className="mt-0.5" />
            {m.transfers.saveFailed}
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
              saveDisabled={!canSave}
            />
          </div>
        ) : (
          <button
            type="submit"
            disabled={!canSave}
            className={`${canSave ? 'commit' : 'unavailable'} mx-4 mt-[18px] flex min-h-[52px] w-[calc(100%-32px)] items-center justify-center gap-2 rounded-pill text-base font-bold md:mx-0 md:w-full`}
          >
            <Icon name="check" size={20} strokeWidth={2.25} />
            {m.common.save}
          </button>
        )}
      </div>
    </form>
  )
}
