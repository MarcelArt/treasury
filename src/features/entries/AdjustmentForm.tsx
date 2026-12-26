import { useId, useRef, useState } from 'react'
import type { Dispatch, FormEvent, SetStateAction } from 'react'
import { AlertCircleIcon, EyeIcon, EyeOffIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { useEntries } from '#/lib/db/hooks'
import { useLedger } from '#/lib/db/ledger-context'
import { balanceAdjustment, walletBalanceAt } from '#/lib/ledger/adjustment'
import type { Wallet } from '#/lib/ledger/types'
import { parseBalance } from '#/lib/money/money'
import { useServices } from '#/lib/services'
import { cn } from '#/lib/utils'
import { deviceSettings, useDeviceSettings } from '#/lib/settings/device-settings'
import { toast } from '#/features/feedback/toast-store'
import { AmountText } from '#/features/money/AmountText'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '#/components/ui/field'
import { DecimalAmountInput } from './DecimalAmountInput'
import { DescriptionField, EntryFormFooter } from './EntryForm'
import type { EntryDraft } from './EntryForm'
import { KindSwitch } from './KindSwitch'
import type { EntryFormKind } from './KindSwitch'
import { OccurredAtField } from './OccurredAtField'
import { TagInput } from './TagInput'

/**
 * Balance adjustment inside `AddEntryOverlay`: the person types what the
 * wallet actually holds, and the difference from the recorded balance at
 * "When" is saved as one income (debit) or expense (credit) entry. Description,
 * tags and time are shared with the other kinds through `draft`; an empty
 * description saves as "Balance adjustment". In privacy mode the readout is
 * masked until the eye button reveals it, for this form only.
 */
export function AdjustmentForm({
  wallet,
  onKindChange,
  draft,
  onDraftChange,
  onCancel,
  onDone,
}: {
  wallet: Wallet
  onKindChange: (kind: EntryFormKind) => void
  draft: EntryDraft
  onDraftChange: Dispatch<SetStateAction<EntryDraft>>
  onCancel: () => void
  onDone: () => void
}) {
  const { m, intlLocale } = useI18n()
  const { repo } = useLedger()
  const { now } = useServices()
  const { privacyMode } = useDeviceSettings()
  const entries = useEntries(wallet.id)
  const balanceId = useId()
  const balanceHintId = useId()
  const balanceErrorId = useId()
  const tagsId = useId()
  const tagsLabelId = useId()
  const whenId = useId()
  const whenLabelId = useId()
  const balanceInput = useRef<HTMLInputElement>(null)
  const descriptionInput = useRef<HTMLInputElement>(null)
  const busy = useRef(false)

  const [balanceText, setBalanceText] = useState('')
  const [balanceError, setBalanceError] = useState(false)
  const [failed, setFailed] = useState(false)
  // Unmasks the readout here without turning privacy mode off for the screen behind.
  const [revealed, setRevealed] = useState(false)
  const masked = privacyMode && !revealed

  const { description, tags, occurredAt } = draft
  const actual = parseBalance(balanceText.replace(/[.,]$/, ''), intlLocale)
  const at = occurredAt ?? new Date(now()).toISOString()
  const recorded = entries === undefined ? null : walletBalanceAt(entries, wallet.id, at)
  const change = recorded !== null && actual !== null ? balanceAdjustment(recorded, actual) : undefined

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy.current || entries === undefined) return
    if (actual === null) {
      setBalanceError(true)
      balanceInput.current?.focus()
      return
    }
    // Recomputed at the save moment, so the entry lands exactly on the actual balance.
    const savedAt = occurredAt ?? new Date(now()).toISOString()
    const adjustment = balanceAdjustment(walletBalanceAt(entries, wallet.id, savedAt), actual)
    if (!adjustment) return

    busy.current = true
    setFailed(false)
    try {
      await repo.addEntry({
        walletId: wallet.id,
        kind: adjustment.kind,
        amount: adjustment.amount,
        description: description.trim() || m.adjustments.description,
        tags,
        occurredAt: savedAt,
      })
      deviceSettings.update({ lastWalletId: wallet.id })
      toast.show({ message: m.adjustments.saved })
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

      <KindSwitch value="adjustment" onChange={onKindChange} />

      <FieldGroup className="gap-3">
        <Field data-invalid={balanceError || undefined}>
          <FieldLabel htmlFor={balanceId}>{m.adjustments.actualBalance}</FieldLabel>
          <DecimalAmountInput
            id={balanceId}
            inputRef={balanceInput}
            currency={wallet.currency}
            value={balanceText}
            onChange={(next) => {
              setBalanceText(next)
              setBalanceError(false)
            }}
            invalid={balanceError}
            describedBy={balanceError ? balanceErrorId : balanceHintId}
          />
          {balanceError ? (
            <FieldError id={balanceErrorId}>{m.adjustments.actualBalanceRequired}</FieldError>
          ) : (
            <FieldDescription id={balanceHintId}>{m.adjustments.actualBalanceHint}</FieldDescription>
          )}
        </Field>

        <dl
          aria-live="polite"
          className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1.5 rounded-md border border-border bg-muted/40 px-3 py-2.5 text-sm"
        >
          <dt className="text-muted-foreground">{m.adjustments.recordedBalance}</dt>
          <dd className="flex items-center justify-end gap-1.5 font-semibold tabular-nums">
            {privacyMode && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className={cn(
                  'touch-hit -my-1 size-6',
                  masked ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
                aria-label={masked ? m.privacy.showAmounts : m.privacy.hideAmounts}
                aria-pressed={!masked}
                onClick={() => setRevealed((shown) => !shown)}
              >
                {masked ? (
                  <EyeOffIcon className="size-4" aria-hidden="true" />
                ) : (
                  <EyeIcon className="size-4" aria-hidden="true" />
                )}
              </Button>
            )}
            {recorded === null ? (
              '—'
            ) : (
              <AmountText amount={recorded} currency={wallet.currency} tone="balance" allowPrivacy={!revealed} />
            )}
          </dd>
          <dt className="text-muted-foreground">{m.adjustments.difference}</dt>
          <dd className="text-right font-semibold tabular-nums">
            {change ? (
              <AmountText amount={change.amount} currency={wallet.currency} tone={change.kind} allowPrivacy={!revealed} />
            ) : change === null ? (
              <AmountText amount={0} currency={wallet.currency} allowPrivacy={!revealed} />
            ) : (
              '—'
            )}
          </dd>
          {change !== undefined && (
            <dd className="col-span-2 text-right text-xs text-muted-foreground">
              {change === null
                ? m.adjustments.noDifference
                : change.kind === 'income'
                  ? m.adjustments.asIncome
                  : m.adjustments.asExpense}
            </dd>
          )}
        </dl>

        <DescriptionField
          inputRef={descriptionInput}
          value={description}
          onChange={(next) => onDraftChange((prev) => ({ ...prev, description: next }))}
          error={false}
          required={false}
          placeholder={m.adjustments.description}
        />

        <Field>
          <FieldLabel htmlFor={tagsId} id={tagsLabelId}>
            {m.entries.tags}
          </FieldLabel>
          <TagInput
            id={tagsId}
            value={tags}
            onChange={(next) => onDraftChange((prev) => ({ ...prev, tags: next }))}
            labelledBy={tagsLabelId}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor={whenId} id={whenLabelId}>
            {m.entries.when}
          </FieldLabel>
          <OccurredAtField
            id={whenId}
            value={occurredAt}
            onChange={(next) => onDraftChange((prev) => ({ ...prev, occurredAt: next }))}
            labelledBy={whenLabelId}
          />
        </Field>
      </FieldGroup>

      {failed && (
        <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-destructive">
          <AlertCircleIcon className="size-4 shrink-0" />
          {m.adjustments.saveFailed}
        </p>
      )}

      <EntryFormFooter onCancel={onCancel} saveDisabled={recorded === null || change === null} />
    </form>
  )
}
