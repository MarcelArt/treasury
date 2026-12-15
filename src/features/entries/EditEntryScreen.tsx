import { useId, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useI18n } from '#/lib/i18n/i18n'
import { useEntry, useWallets } from '#/lib/db/hooks'
import { useLedger } from '#/lib/db/ledger-context'
import type { Entry, Wallet } from '#/lib/ledger/types'
import { toast } from '#/features/feedback/toast-store'
import { TransferForm } from '#/features/transfers/TransferForm'
import { Icon } from '#/features/ui/Icon'
import { EntryForm, TopBar } from './EntryForm'
import type { AmountMode } from './EntryForm'
import { useNavigateBack } from './navigate-back'

export const UNDO_DELETE_MS = 6000

/**
 * /entries/$entryId: edits an income, an expense, or a transfer pair, or
 * deletes it with an Undo toast (no confirmation, because undo exists). For a
 * plain entry the wallet can change only to one with the same currency; for a
 * transfer half, editing or deleting applies to both halves.
 */
export function EditEntryScreen({
  id,
  amountMode,
  onDone,
}: {
  id: string
  amountMode?: AmountMode
  /** Called on close, save, or delete; defaults to navigating back. */
  onDone?: () => void
}) {
  const entry = useEntry(id)
  const wallets = useWallets({ includeArchived: true })
  const navigateBack = useNavigateBack()
  const close = onDone ?? navigateBack
  // Set once the entry is deleted, so the screen does not flash "not found" while it leaves.
  const [leavingId, setLeavingId] = useState<string | null>(null)

  if (leavingId === id || entry === undefined || wallets === undefined) return null
  const wallet = entry && wallets.find((w) => w.id === entry.walletId)
  if (!entry || !wallet) return <EntryNotFound onClose={close} />

  if (entry.transferId !== null) {
    return (
      <EditTransfer
        key={entry.transferId}
        entryId={entry.id}
        transferId={entry.transferId}
        wallets={wallets}
        amountMode={amountMode}
        onClose={close}
        onDeleted={() => {
          setLeavingId(id)
          close()
        }}
      />
    )
  }

  return (
    <EditForm
      key={entry.id}
      wallets={wallets}
      entry={entry}
      currency={wallet.currency}
      amountMode={amountMode}
      onClose={close}
      onDeleted={() => {
        setLeavingId(id)
        close()
      }}
    />
  )
}

function EditTransfer({
  entryId,
  transferId,
  wallets,
  amountMode,
  onClose,
  onDeleted,
}: {
  entryId: string
  transferId: string
  wallets: readonly Wallet[]
  amountMode?: AmountMode
  onClose: () => void
  onDeleted: () => void
}) {
  const { m } = useI18n()
  const { repo } = useLedger()
  const busy = useRef(false)

  async function remove() {
    if (busy.current) return
    busy.current = true
    try {
      const { undo } = await repo.deleteEntry(entryId)
      toast.show({
        message: m.transfers.deleted,
        action: {
          label: m.toast.undo,
          onAction: () => undo().catch(() => void toast.show({ message: m.transfers.undoFailed })),
        },
        durationMs: UNDO_DELETE_MS,
      })
      onDeleted()
    } catch {
      toast.show({ message: m.transfers.deleteFailed })
    } finally {
      busy.current = false
    }
  }

  return (
    <TransferForm
      mode="edit"
      transferId={transferId}
      wallets={wallets}
      amountMode={amountMode}
      onClose={onClose}
      onDone={onClose}
      onDelete={() => void remove()}
      onMissing={() => <EntryNotFound onClose={onClose} />}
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
