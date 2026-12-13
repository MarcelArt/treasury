import { useId, useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { useI18n } from '#/lib/i18n/i18n'
import { useEntries } from '#/lib/db/hooks'
import { useLedger } from '#/lib/db/ledger-context'
import { CurrencyLockedError } from '#/lib/db/ledger-repo'
import { walletInputSchema } from '#/lib/ledger/schema'
import type { Wallet } from '#/lib/ledger/types'
import { Icon } from '#/features/ui/Icon'
import { Sheet } from '#/features/ui/Sheet'
import { CurrencyPicker } from './CurrencyPicker'

const DEFAULT_CURRENCY = 'IDR'

/**
 * The wallet form in a sheet: name (1–60 characters, trimmed) and currency
 * (IDR by default). Without `wallet` it creates one; with it, it edits that
 * wallet, and the currency is locked once the wallet has an entry. Closes
 * itself after saving.
 */
export function WalletForm({ wallet, onClose }: { wallet?: Wallet; onClose: () => void }) {
  const { m } = useI18n()
  const { repo } = useLedger()
  const nameId = useId()
  const nameErrorId = useId()
  // A create form looks up a wallet id that never exists, so this stays [].
  const entries = useEntries(wallet?.id ?? '')
  // Set when the repository refused a currency change that raced an entry arriving by sync.
  const [refused, setRefused] = useState(false)
  const [failed, setFailed] = useState(false)
  // While the entries load, an edit form shows the currency as locked rather than offering a choice it may take back.
  const locked = wallet !== undefined && (refused || entries === undefined || entries.length > 0)

  const form = useForm({
    defaultValues: { name: wallet?.name ?? '', currency: wallet?.currency ?? DEFAULT_CURRENCY },
    validators: { onSubmit: walletInputSchema },
    onSubmit: async ({ value }) => {
      setFailed(false)
      try {
        if (wallet) {
          await repo.updateWallet(wallet.id, { name: value.name, currency: locked ? wallet.currency : value.currency })
        } else {
          await repo.createWallet(value)
        }
        onClose()
      } catch (error) {
        if (error instanceof CurrencyLockedError) setRefused(true)
        else setFailed(true)
      }
    },
  })

  return (
    <Sheet title={wallet ? m.wallets.editWallet : m.wallets.newWallet} onClose={onClose}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          event.stopPropagation()
          void form.handleSubmit()
        }}
      >
        <form.Field name="name">
          {(field) => {
            const invalid = field.state.meta.errors.length > 0
            return (
              <div className="mt-2">
                <label htmlFor={nameId} className="mx-0.5 mb-1.5 block text-[13px] font-medium text-fg-muted">
                  {m.wallets.name}
                </label>
                <span
                  className={`slot flex min-h-12 items-center rounded-tile px-3.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus ${
                    invalid ? 'shadow-[var(--slot-shadow),inset_0_0_0_1.5px_var(--color-expense)]' : ''
                  }`}
                >
                  <input
                    id={nameId}
                    data-autofocus
                    value={field.state.value}
                    onChange={(e) => field.handleChange(e.target.value)}
                    onBlur={field.handleBlur}
                    maxLength={60}
                    autoComplete="off"
                    placeholder={m.wallets.namePlaceholder}
                    aria-invalid={invalid}
                    aria-describedby={invalid ? nameErrorId : undefined}
                    className="min-w-0 flex-1 bg-transparent text-base font-semibold outline-none placeholder:font-medium placeholder:text-fg-muted"
                  />
                </span>
                {invalid && (
                  <p id={nameErrorId} className="mx-0.5 mt-1.5 flex items-start gap-1.5 text-[13px] font-semibold text-expense">
                    <Icon name="alert" size={16} strokeWidth={2} className="mt-px" />
                    {field.state.value.trim() === '' ? m.wallets.nameRequired : m.wallets.nameTooLong}
                  </p>
                )}
              </div>
            )
          }}
        </form.Field>

        <div className="mt-3.5">
          <form.Field name="currency">
            {(field) => (
              <CurrencyPicker
                value={locked && wallet ? wallet.currency : field.state.value}
                onChange={(code) => field.handleChange(code)}
                locked={locked}
              />
            )}
          </form.Field>
        </div>

        {failed && (
          <p role="alert" className="mt-3 flex items-start gap-2 text-[15px] font-semibold text-expense">
            <Icon name="alert" size={18} strokeWidth={2} className="mt-0.5" />
            {m.wallets.saveFailed}
          </p>
        )}

        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(submitting) => (
            <button
              type="submit"
              disabled={submitting}
              className="commit mt-[18px] flex min-h-[52px] w-full items-center justify-center gap-2 rounded-pill text-base font-bold"
            >
              <Icon name="check" size={20} strokeWidth={2.25} />
              {wallet ? m.common.save : m.wallets.createWallet}
            </button>
          )}
        </form.Subscribe>
      </form>
    </Sheet>
  )
}
