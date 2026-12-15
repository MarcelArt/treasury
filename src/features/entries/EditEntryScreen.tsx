import { useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { useI18n } from '#/lib/i18n/i18n'
import { useEntry, useWallets } from '#/lib/db/hooks'
import { useLedger } from '#/lib/db/ledger-context'
import type { Entry, Wallet } from '#/lib/ledger/types'
import { formatAmount } from '#/lib/money/money'
import { toast } from '#/features/feedback/toast-store'
import { Icon } from '#/features/ui/Icon'
import { AmountSign, readoutFontSize } from './AmountReadout'
import { EntryForm, FormRow, TopBar } from './EntryForm'
import type { AmountMode } from './EntryForm'
import { useNavigateBack } from './navigate-back'

export const UNDO_DELETE_MS = 6000

/**
 * /entries/$entryId: edits an income or expense, or deletes it with an Undo
 * toast (no confirmation, because undo exists). The wallet can change only
 * to one with the same currency. A transfer half is shown read-only until
 * step 09 brings its editor.
 */
export function EditEntryScreen({ id, amountMode }: { id: string; amountMode?: AmountMode }) {
  const entry = useEntry(id)
  const wallets = useWallets({ includeArchived: true })
  const close = useNavigateBack()
  // Set once the entry is deleted, so the screen does not flash "not found" while it leaves.
  const [leaving, setLeaving] = useState(false)

  if (leaving || entry === undefined || wallets === undefined) return null
  const wallet = entry && wallets.find((w) => w.id === entry.walletId)
  if (!entry || !wallet) return <EntryNotFound onClose={close} />
  if (entry.transferId !== null) return <TransferView entry={entry} wallet={wallet} onClose={close} />

  return (
    <EditForm
      key={entry.id}
      wallets={wallets}
      entry={entry}
      currency={wallet.currency}
      amountMode={amountMode}
      onClose={close}
      onDeleted={() => {
        setLeaving(true)
        close()
      }}
    />
  )
}

function EditForm({
  wallets,
  entry,
  currency,
  amountMode,
  onClose,
  onDeleted,
}: {
  wallets: readonly Wallet[]
  entry: Entry
  currency: string
  amountMode?: AmountMode
  onClose: () => void
  onDeleted: () => void
}) {
  const { m } = useI18n()
  const { repo } = useLedger()
  const [kind, setKind] = useState(entry.kind)
  const busy = useRef(false)

  async function remove() {
    if (busy.current) return
    busy.current = true
    try {
      const { undo } = await repo.deleteEntry(entry.id)
      toast.show({
        message: m.entries.deleted,
        action: {
          label: m.toast.undo,
          onAction: () => undo().catch(() => void toast.show({ message: m.entries.undoFailed })),
        },
        durationMs: UNDO_DELETE_MS,
      })
      onDeleted()
    } catch {
      toast.show({ message: m.entries.deleteFailed })
    } finally {
      busy.current = false
    }
  }

  return (
    <EntryForm
      wallets={wallets}
      entry={entry}
      kind={kind}
      onKindChange={setKind}
      walletId={entry.walletId}
      currency={currency}
      amountMode={amountMode}
      onClose={onClose}
      onDone={onClose}
      onDelete={() => void remove()}
    />
  )
}

/** A transfer half, read-only until step 09's transfer editor. */
function TransferView({ entry, wallet, onClose }: { entry: Entry; wallet: Wallet; onClose: () => void }) {
  const { m, intlLocale } = useI18n()
  const titleId = useId()
  const amount = formatAmount(entry.amount, wallet.currency, intlLocale)
  const when = new Intl.DateTimeFormat(intlLocale, { dateStyle: 'full', timeStyle: 'short' }).format(new Date(entry.occurredAt))

  return (
    <section aria-labelledby={titleId} className="pt-[var(--sa-top)] md:max-w-[560px] md:px-7 md:pt-[calc(18px+var(--sa-top))]">
      <TopBar titleId={titleId} title={m.entries.transferTitle} onClose={onClose} />
      <div className="readout mx-4 mt-0.5 flex min-h-[86px] flex-col justify-between rounded-plate px-4 py-2.5 md:mx-0">
        <div className="flex items-baseline justify-between gap-3 text-[13px] font-medium text-readout-muted">
          <span>{m.entries.amount}</span>
          <span className="min-w-0 truncate">{wallet.name}</span>
        </div>
        <p
          className="flex items-center justify-end gap-1 leading-[1.05] font-medium tracking-[-0.02em] whitespace-nowrap"
          style={{ fontSize: readoutFontSize(amount) }}
        >
          <AmountSign kind="transfer" />
          {amount}
        </p>
      </div>
      <p className="mx-5 mt-3 flex items-center gap-2 text-sm text-fg-muted md:mx-0.5">
        <Icon name="transfer" size={18} />
        {m.entries.transferReadOnly}
      </p>
      <div className="mx-4 mt-2 border-t border-border md:mx-0">
        <ReadOnlyRow label={m.entries.description}>
          {entry.description}
        </ReadOnlyRow>
        <ReadOnlyRow label={m.entries.wallet}>
          {wallet.name}
        </ReadOnlyRow>
        {entry.tags.length > 0 && (
          <ReadOnlyRow label={m.entries.tags}>
            {entry.tags.join(', ')}
          </ReadOnlyRow>
        )}
        <ReadOnlyRow label={m.entries.when}>
          {when}
        </ReadOnlyRow>
      </div>
    </section>
  )
}

function ReadOnlyRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <FormRow labelId={useId()} label={label}>
      <span className="min-w-0 flex-1 py-2.5 text-[15px] font-semibold break-words">
        {children}
      </span>
    </FormRow>
  )
}

function EntryNotFound({ onClose }: { onClose: () => void }) {
  const { m } = useI18n()
  const titleId = useId()
  return (
    <section aria-labelledby={titleId} className="pt-[var(--sa-top)] md:max-w-[560px] md:px-7 md:pt-[calc(18px+var(--sa-top))]">
      <TopBar titleId={titleId} title={m.entries.editTitle} onClose={onClose} />
      <div className="mx-6 mt-5 text-center md:mx-0">
        <div className="readout rounded-plate px-[18px] py-[22px]">
          <p className="text-[15px]">{m.entries.notFound}</p>
        </div>
        <Link
          to="/"
          className="key mt-[18px] inline-flex min-h-12 items-center gap-2 rounded-[24px] px-[18px] text-[15px] font-semibold no-underline"
        >
          <Icon name="chevLeft" size={18} strokeWidth={2} />
          {m.entries.backHome}
        </Link>
      </div>
    </section>
  )
}
