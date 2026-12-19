import { useId, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertCircleIcon } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '#/components/ui/field'
import { Input } from '#/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '#/components/ui/input-group'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '#/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { DecimalAmountInput } from '#/features/entries/DecimalAmountInput'
import { EntryFormFooter, amountFromText } from '#/features/entries/EntryForm'
import { OccurredAtField } from '#/features/entries/OccurredAtField'
import { toast } from '#/features/feedback/toast-store'
import { useLedger } from '#/lib/db/ledger-context'
import { FuturePurchaseDateError, GoldWalletCurrencyError, WalletArchivedError } from '#/lib/db/ledger-repo'
import { isPurchasedAtInFuture } from '#/lib/gold/schema'
import { STANDARD_GOLD_WEIGHTS } from '#/lib/gold/types'
import type { GoldBrand, GoldHolding } from '#/lib/gold/types'
import { formatWeightKey } from '#/lib/gold/valuation'
import { useI18n } from '#/lib/i18n/i18n'
import type { Wallet } from '#/lib/ledger/types'
import { formatAmountForInput } from '#/lib/money/money'
import { useServices } from '#/lib/services'
import { goldBrandLabel } from './format'

export const STANDALONE_WALLET_VALUE = '__standalone__'
const NOTE_MAX = 200
const COUNTER_FROM = 180
const MAX_WEIGHT_GRAMS = 100_000

type WeightParseResult = { ok: true; value: number } | { ok: false; reason: 'required' | 'decimals' }

/**
 * Parses a gram weight accepting either `.` or `,` as the decimal separator,
 * requiring a positive value `<= 100_000` with at most 4 decimal places.
 */
export function parseWeightGrams(raw: string): WeightParseResult {
  const trimmed = raw.trim()
  if (trimmed === '') return { ok: false, reason: 'required' }

  const match = /^(?:(\d+)(?:[.,](\d*))?|[.,](\d+))$/.exec(trimmed)
  if (!match) return { ok: false, reason: 'required' }

  const fraction = match[2] ?? match[3] ?? ''
  if (fraction.length > 4) return { ok: false, reason: 'decimals' }

  const value = Number(trimmed.replace(',', '.'))
  if (!Number.isFinite(value) || value <= 0 || value > MAX_WEIGHT_GRAMS) {
    return { ok: false, reason: 'required' }
  }

  const rounded = Math.round(value * 10_000) / 10_000
  if (rounded <= 0) return { ok: false, reason: 'required' }
  return { ok: true, value: rounded }
}

export interface GoldHoldingFormProps {
  /** Undefined in add mode; existing holding in edit mode. */
  holding?: GoldHolding
  /** Current linked entry's walletId (if holding is linked and the entry is still live). */
  linkedWalletId?: string | null
  /** Active IDR wallets available for optional linking (plus the currently linked wallet even if archived). */
  idrWallets: readonly Wallet[]
  onDone: () => void
  onCancel: () => void
  onDelete?: () => Promise<void>
}

/**
 * Compact form for adding or editing a gold holding (Antam or UBS) with
 * denomination quick-picks + custom gram weight, IDR buy price, backdatable
 * `purchasedAt` bounded at now, optional note, and optional active IDR wallet
 * linking (standalone by default).
 */
export function GoldHoldingForm({
  holding,
  linkedWalletId = null,
  idrWallets,
  onDone,
  onCancel,
  onDelete,
}: GoldHoldingFormProps) {
  const { m, intlLocale } = useI18n()
  const { repo } = useLedger()
  const { now } = useServices()

  const brandLabelId = useId()
  const weightId = useId()
  const weightErrorId = useId()
  const priceId = useId()
  const priceErrorId = useId()
  const whenId = useId()
  const whenLabelId = useId()
  const whenErrorId = useId()
  const noteId = useId()
  const walletId = useId()

  const weightInput = useRef<HTMLInputElement>(null)
  const priceInput = useRef<HTMLInputElement>(null)
  const whenInput = useRef<HTMLInputElement>(null)
  const busy = useRef(false)

  const selectableWallets = useMemo(
    () => idrWallets.filter((w) => !w.deleted && w.currency === 'IDR' && (!w.archived || w.id === linkedWalletId)),
    [idrWallets, linkedWalletId],
  )

  const [brand, setBrand] = useState<GoldBrand>(() => holding?.brand ?? 'antam')
  const [weightText, setWeightText] = useState(() => (holding ? formatWeightKey(holding.weightGrams) : ''))
  const [priceText, setPriceText] = useState(() =>
    holding ? formatAmountForInput(holding.buyPrice, intlLocale) : '',
  )
  const [purchasedAt, setPurchasedAt] = useState<string | undefined>(() => holding?.purchasedAt)
  const [note, setNote] = useState(() => holding?.note ?? '')
  const [selectedWallet, setSelectedWallet] = useState<string>(() =>
    linkedWalletId && selectableWallets.some((w) => w.id === linkedWalletId) ? linkedWalletId : STANDALONE_WALLET_VALUE,
  )

  const [weightError, setWeightError] = useState<'required' | 'decimals' | null>(null)
  const [priceError, setPriceError] = useState(false)
  const [futureTimeError, setFutureTimeError] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const parsedWeight = parseWeightGrams(weightText)
  const buyPrice = amountFromText(priceText, intlLocale)
  const nowIsoStr = new Date(now()).toISOString()

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy.current) return

    const nextWeightError = parsedWeight.ok ? null : parsedWeight.reason
    const nextPriceError = buyPrice === null
    const nextFutureError = Boolean(purchasedAt && isPurchasedAtInFuture(purchasedAt, now()))

    setWeightError(nextWeightError)
    setPriceError(nextPriceError)
    setFutureTimeError(nextFutureError)
    setSaveError(null)

    if (nextWeightError !== null) {
      weightInput.current?.focus()
      return
    }
    if (nextPriceError || buyPrice === null) {
      priceInput.current?.focus()
      return
    }
    if (nextFutureError) {
      whenInput.current?.focus()
      return
    }
    if (!parsedWeight.ok) return

    const trimmedNote = note.trim()
    const brandLabel = goldBrandLabel(brand, m)
    const weightKey = formatWeightKey(parsedWeight.value)
    const linkedDescription = m.gold.goldPurchaseDescription(brandLabel, weightKey, trimmedNote)
    const isStandalone = selectedWallet === STANDALONE_WALLET_VALUE

    busy.current = true
    try {
      if (holding) {
        const nextWalletId = isStandalone ? (linkedWalletId ? null : undefined) : selectedWallet
        await repo.updateGoldHolding(holding.id, {
          brand,
          weightGrams: parsedWeight.value,
          buyPrice,
          purchasedAt,
          note: trimmedNote,
          walletId: nextWalletId,
          linkedDescription: isStandalone ? undefined : linkedDescription,
        })
      } else {
        const nextWalletId = isStandalone ? undefined : selectedWallet
        await repo.addGoldHolding({
          brand,
          weightGrams: parsedWeight.value,
          buyPrice,
          purchasedAt,
          note: trimmedNote,
          walletId: nextWalletId,
          linkedDescription: nextWalletId ? linkedDescription : undefined,
        })
      }
      toast.show({ message: m.gold.savedToast })
      onDone()
    } catch (error) {
      if (error instanceof FuturePurchaseDateError) {
        setFutureTimeError(true)
        whenInput.current?.focus()
      } else if (error instanceof GoldWalletCurrencyError || error instanceof WalletArchivedError) {
        setSaveError(m.gold.idrWalletOnlyError)
      } else {
        setSaveError(m.gold.saveFailed)
      }
    } finally {
      busy.current = false
    }
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
      <FieldGroup className="gap-3">
        <Field>
          <FieldLabel id={brandLabelId}>{m.gold.brand}</FieldLabel>
          <ToggleGroup
            type="single"
            variant="outline"
            spacing={0}
            value={brand}
            onValueChange={(next) => {
              if (next === 'antam' || next === 'ubs') setBrand(next)
            }}
            aria-labelledby={brandLabelId}
            className="w-full"
          >
            <ToggleGroupItem value="antam" className="h-10 flex-1 md:h-9">
              {m.gold.antam}
            </ToggleGroupItem>
            <ToggleGroupItem value="ubs" className="h-10 flex-1 md:h-9">
              {m.gold.ubs}
            </ToggleGroupItem>
          </ToggleGroup>
        </Field>

        <Field data-invalid={weightError !== null || undefined}>
          <FieldLabel htmlFor={weightId}>{m.gold.weightGrams}</FieldLabel>
          <div className="flex flex-wrap gap-1" role="group" aria-label={m.gold.weightGrams}>
            {STANDARD_GOLD_WEIGHTS.map((weight) => {
              const key = formatWeightKey(weight)
              const selected = parsedWeight.ok && parsedWeight.value === weight
              return (
                <Button
                  key={key}
                  type="button"
                  variant={selected ? 'secondary' : 'outline'}
                  size="xs"
                  aria-pressed={selected}
                  onClick={() => {
                    setWeightText(key)
                    setWeightError(null)
                  }}
                  className="tabular-nums"
                >
                  {key}g
                </Button>
              )
            })}
          </div>
          <InputGroup>
            <InputGroupInput
              ref={weightInput}
              id={weightId}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={weightText}
              onChange={(event) => {
                setWeightText(event.target.value)
                setWeightError(null)
              }}
              placeholder={m.gold.customWeightPlaceholder}
              aria-required="true"
              aria-invalid={weightError !== null || undefined}
              aria-describedby={weightError !== null ? weightErrorId : undefined}
              className="font-semibold tabular-nums"
            />
            <InputGroupAddon align="inline-end" className="font-semibold text-muted-foreground">
              g
            </InputGroupAddon>
          </InputGroup>
          {weightError !== null && (
            <FieldError id={weightErrorId}>
              {weightError === 'decimals' ? m.gold.weightDecimalsError : m.gold.weightRequired}
            </FieldError>
          )}
        </Field>

        <Field data-invalid={priceError || undefined}>
          <FieldLabel htmlFor={priceId}>{m.gold.buyPrice}</FieldLabel>
          <DecimalAmountInput
            id={priceId}
            inputRef={priceInput}
            currency="IDR"
            value={priceText}
            onChange={(next) => {
              setPriceText(next)
              setPriceError(false)
            }}
            invalid={priceError}
            describedBy={priceError ? priceErrorId : undefined}
          />
          {priceError && <FieldError id={priceErrorId}>{m.gold.priceRequired}</FieldError>}
        </Field>

        <Field data-invalid={futureTimeError || undefined}>
          <FieldLabel htmlFor={whenId} id={whenLabelId}>
            {m.gold.purchasedAt}
          </FieldLabel>
          <OccurredAtField
            id={whenId}
            inputRef={whenInput}
            value={purchasedAt}
            onChange={(next) => {
              setPurchasedAt(next)
              setFutureTimeError(false)
            }}
            labelledBy={whenLabelId}
            maxIso={nowIsoStr}
            alwaysOpen={Boolean(holding)}
            invalid={futureTimeError}
            describedBy={futureTimeError ? whenErrorId : undefined}
          />
          {futureTimeError && <FieldError id={whenErrorId}>{m.gold.futureTimeError}</FieldError>}
        </Field>

        <Field>
          <div className="flex items-center justify-between gap-2">
            <FieldLabel htmlFor={noteId}>{m.gold.note}</FieldLabel>
            {note.length > COUNTER_FROM && (
              <span className="text-xs tabular-nums text-muted-foreground">{m.gold.noteCount(note.length)}</span>
            )}
          </div>
          <Input
            id={noteId}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={NOTE_MAX}
            placeholder={m.gold.notePlaceholder}
            autoComplete="off"
          />
        </Field>

        <Field>
          <div className="flex items-center justify-between gap-2">
            <FieldLabel htmlFor={selectableWallets.length > 0 ? walletId : undefined}>
              {m.gold.walletLinkLabel}
            </FieldLabel>
            {selectableWallets.length > 0 && (
              <span className="text-xs text-muted-foreground">{m.gold.walletLinkHint}</span>
            )}
          </div>
          {selectableWallets.length > 0 ? (
            <Select
              value={selectedWallet}
              onValueChange={(next) => {
                setSelectedWallet(next)
                setSaveError(null)
              }}
            >
              <SelectTrigger id={walletId} aria-label={m.gold.walletLinkLabel} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={STANDALONE_WALLET_VALUE}>{m.gold.standaloneOption}</SelectItem>
                  {selectableWallets.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.archived ? `${w.name} (${m.history.archived})` : w.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          ) : (
            <p className="text-xs text-muted-foreground">{m.gold.noIdrWallets}</p>
          )}
        </Field>
      </FieldGroup>

      {saveError && (
        <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-destructive">
          <AlertCircleIcon className="size-4 shrink-0" />
          {saveError}
        </p>
      )}

      <EntryFormFooter onCancel={onCancel} onDelete={onDelete ? () => void onDelete() : undefined} />
    </form>
  )
}
