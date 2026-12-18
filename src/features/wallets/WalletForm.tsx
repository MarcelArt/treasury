import { useId, useRef, useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { AlertCircleIcon, CheckIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { useEntries } from '#/lib/db/hooks'
import { useLedger } from '#/lib/db/ledger-context'
import { CurrencyLockedError } from '#/lib/db/ledger-repo'
import { walletInputSchema } from '#/lib/ledger/schema'
import type { Wallet } from '#/lib/ledger/types'
import { useIsTablet } from '#/features/shell/use-is-tablet'
import { Button } from '#/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '#/components/ui/drawer'
import { Field, FieldError, FieldGroup, FieldLabel } from '#/components/ui/field'
import { Input } from '#/components/ui/input'
import { CurrencyPicker } from './CurrencyPicker'

const DEFAULT_CURRENCY = 'IDR'

/**
 * Compact wallet form in a responsive Dialog (`>= 768px`) or bottom Drawer
 * (`< 768px`): name (1–60 characters, trimmed) and currency (IDR by default).
 * Without `wallet` it creates one; with it, it edits that wallet, and the
 * currency is locked once the wallet has an entry. Closes itself after saving.
 */
export function WalletForm({ wallet, onClose }: { wallet?: Wallet; onClose: () => void }) {
  const { m } = useI18n()
  const { repo } = useLedger()
  const isTablet = useIsTablet()
  const nameId = useId()
  const nameErrorId = useId()
  const nameInputRef = useRef<HTMLInputElement>(null)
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

  const title = wallet ? m.wallets.editWallet : m.wallets.newWallet

  const body = (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
      className="flex flex-col gap-4"
    >
      <FieldGroup className="gap-3">
        <form.Field name="name">
          {(field) => {
            const invalid = field.state.meta.errors.length > 0
            return (
              <Field data-invalid={invalid || undefined}>
                <FieldLabel htmlFor={nameId}>{m.wallets.name}</FieldLabel>
                <Input
                  ref={nameInputRef}
                  id={nameId}
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                  onBlur={field.handleBlur}
                  maxLength={60}
                  autoComplete="off"
                  placeholder={m.wallets.namePlaceholder}
                  aria-invalid={invalid}
                  aria-describedby={invalid ? nameErrorId : undefined}
                />
                {invalid && (
                  <FieldError id={nameErrorId}>
                    {field.state.value.trim() === '' ? m.wallets.nameRequired : m.wallets.nameTooLong}
                  </FieldError>
                )}
              </Field>
            )
          }}
        </form.Field>

        <form.Field name="currency">
          {(field) => (
            <CurrencyPicker
              value={locked && wallet ? wallet.currency : field.state.value}
              onChange={(code) => field.handleChange(code)}
              locked={locked}
            />
          )}
        </form.Field>
      </FieldGroup>

      {failed && (
        <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-destructive">
          <AlertCircleIcon className="size-4 shrink-0" aria-hidden="true" />
          {m.wallets.saveFailed}
        </p>
      )}

      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(submitting) => (
          <div className="flex items-center justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>
              {m.common.cancel}
            </Button>
            <Button type="submit" disabled={submitting}>
              <CheckIcon data-icon="inline-start" />
              {wallet ? m.common.save : m.wallets.createWallet}
            </Button>
          </div>
        )}
      </form.Subscribe>
    </form>
  )

  if (isTablet) {
    return (
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
      >
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto p-4 sm:max-w-[420px]"
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            nameInputRef.current?.focus()
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className="sr-only">{title}</DialogDescription>
          </DialogHeader>
          {body}
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Drawer
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DrawerContent
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          nameInputRef.current?.focus()
        }}
      >
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
          <DrawerDescription className="sr-only">{title}</DrawerDescription>
        </DrawerHeader>
        <div className="overflow-y-auto px-4 pt-1 pb-[calc(16px+var(--sa-bottom))]">{body}</div>
      </DrawerContent>
    </Drawer>
  )
}
