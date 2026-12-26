import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { useEntry, useTransferPair, useWallets } from '#/lib/db/hooks'
import { useLedger } from '#/lib/db/ledger-context'
import type { Entry, Wallet } from '#/lib/ledger/types'
import { toast } from '#/features/feedback/toast-store'
import { useIsTablet } from '#/features/shell/use-is-tablet'
import { TransferForm } from '#/features/transfers/TransferForm'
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
import { AdjustmentForm } from './AdjustmentForm'
import { EMPTY_ENTRY_DRAFT, EntryForm } from './EntryForm'
import type { EntryDraft } from './EntryForm'
import type { EntryFormKind } from './KindSwitch'

export const UNDO_DELETE_MS = 6000

/**
 * Responsive overlay shell: centered compact `Dialog` on Tablet/Desktop (`>= 768px`)
 * and bottom `Drawer` with safe-area bottom padding on Phone (`< 768px`).
 */
function ResponsiveEntryShell({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  children: ReactNode
}) {
  const isTablet = useIsTablet()

  if (isTablet) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto p-4 sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className="sr-only">{description}</DialogDescription>
          </DialogHeader>
          {children}
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
          <DrawerDescription className="sr-only">{description}</DrawerDescription>
        </DrawerHeader>
        <div className="overflow-y-auto px-4 pt-1 pb-[calc(16px+var(--sa-bottom))]">{children}</div>
      </DrawerContent>
    </Drawer>
  )
}

/**
 * Wallet-scoped Add Entry / Transfer overlay. Refuses to mount for archived
 * wallets so new entries can only be recorded inside active wallets. Switching
 * `kind` across Expense / Income / Transfer / Adjust preserves the in-progress draft.
 */
export function AddEntryOverlay({
  wallet,
  wallets,
  kind,
  open,
  onKindChange,
  onOpenChange,
}: {
  wallet: Wallet
  wallets: readonly Wallet[]
  kind: EntryFormKind
  open: boolean
  onKindChange: (kind: EntryFormKind) => void
  onOpenChange: (open: boolean) => void
}) {
  if (!open || wallet.archived) return null

  return (
    <AddEntryOverlayContent
      key={wallet.id}
      wallet={wallet}
      wallets={wallets}
      kind={kind}
      open={open}
      onKindChange={onKindChange}
      onOpenChange={onOpenChange}
    />
  )
}

function AddEntryOverlayContent({
  wallet,
  wallets,
  kind,
  open,
  onKindChange,
  onOpenChange,
}: {
  wallet: Wallet
  wallets: readonly Wallet[]
  kind: EntryFormKind
  open: boolean
  onKindChange: (kind: EntryFormKind) => void
  onOpenChange: (open: boolean) => void
}) {
  const { m } = useI18n()
  const [draft, setDraft] = useState<EntryDraft>(EMPTY_ENTRY_DRAFT)
  const close = () => onOpenChange(false)

  return (
    <ResponsiveEntryShell
      open={open}
      onOpenChange={onOpenChange}
      title={m.entries.addToWallet(wallet.name)}
      description={m.entries.lockedToWallet}
    >
      {kind === 'transfer' ? (
        <TransferForm
          mode="add"
          wallets={wallets}
          fromWalletId={wallet.id}
          onKindChange={onKindChange}
          draft={draft}
          onDraftChange={setDraft}
          onCancel={close}
          onDone={close}
        />
      ) : kind === 'adjustment' ? (
        <AdjustmentForm
          wallet={wallet}
          onKindChange={onKindChange}
          draft={draft}
          onDraftChange={setDraft}
          onCancel={close}
          onDone={close}
        />
      ) : (
        <EntryForm
          wallet={wallet}
          kind={kind}
          onKindChange={onKindChange}
          draft={draft}
          onDraftChange={setDraft}
          onCancel={close}
          onDone={close}
        />
      )}
    </ResponsiveEntryShell>
  )
}

/**
 * Edit Entry / Transfer overlay. Loads the entry and wallets (including archived
 * ones, because existing entries in archived wallets remain editable), mounts
 * `TransferForm` for transfer halves or `EntryForm` for plain entries, and
 * deletes immediately with an Undo toast.
 */
export function EditEntryOverlay({
  entryId,
  open,
  onOpenChange,
}: {
  entryId: string | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  if (!open || !entryId) return null
  return <EditEntryOverlayLoader entryId={entryId} open={open} onOpenChange={onOpenChange} />
}

function EditEntryOverlayLoader({
  entryId,
  open,
  onOpenChange,
}: {
  entryId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { m } = useI18n()
  const entry = useEntry(entryId)
  const wallets = useWallets({ includeArchived: true })
  const [leavingId, setLeavingId] = useState<string | null>(null)
  const close = () => onOpenChange(false)

  if (leavingId === entryId || entry === undefined || wallets === undefined) return null

  const wallet = entry ? wallets.find((w) => w.id === entry.walletId) : undefined
  if (!entry || !wallet) {
    return (
      <ResponsiveEntryShell
        open={open}
        onOpenChange={onOpenChange}
        title={m.entries.editTitle}
        description={m.entries.notFound}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">{m.entries.notFound}</p>
          <div className="flex justify-end">
            <Button type="button" variant="outline" onClick={close}>
              {m.common.close}
            </Button>
          </div>
        </div>
      </ResponsiveEntryShell>
    )
  }

  if (entry.transferId !== null) {
    return (
      <EditTransferOverlayBody
        key={entry.transferId}
        entryId={entry.id}
        transferId={entry.transferId}
        wallets={wallets}
        open={open}
        onOpenChange={onOpenChange}
        onDeleted={() => {
          setLeavingId(entryId)
          onOpenChange(false)
        }}
      />
    )
  }

  return (
    <EditEntryOverlayBody
      key={entry.id}
      entry={entry}
      wallet={wallet}
      open={open}
      onOpenChange={onOpenChange}
      onDeleted={() => {
        setLeavingId(entryId)
        onOpenChange(false)
      }}
    />
  )
}

function EditEntryOverlayBody({
  entry,
  wallet,
  open,
  onOpenChange,
  onDeleted,
}: {
  entry: Entry
  wallet: Wallet
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted: () => void
}) {
  const { m } = useI18n()
  const { repo } = useLedger()
  const [kind, setKind] = useState(entry.kind)
  const busy = useRef(false)
  const close = () => onOpenChange(false)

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
    <ResponsiveEntryShell
      open={open}
      onOpenChange={onOpenChange}
      title={m.entries.editTitle}
      description={m.entries.lockedToWallet}
    >
      <EntryForm
        wallet={wallet}
        entry={entry}
        kind={kind}
        onKindChange={setKind}
        onCancel={close}
        onDone={close}
        onDelete={() => void remove()}
      />
    </ResponsiveEntryShell>
  )
}

function EditTransferOverlayBody({
  entryId,
  transferId,
  wallets,
  open,
  onOpenChange,
  onDeleted,
}: {
  entryId: string
  transferId: string
  wallets: readonly Wallet[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted: () => void
}) {
  const { m } = useI18n()
  const { repo } = useLedger()
  const pair = useTransferPair(transferId)
  const busy = useRef(false)
  const close = () => onOpenChange(false)

  if (pair === undefined) return null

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
    <ResponsiveEntryShell
      open={open}
      onOpenChange={onOpenChange}
      title={m.transfers.editTitle}
      description={m.transfers.editTitle}
    >
      <TransferForm
        mode="edit"
        transferId={transferId}
        pair={pair}
        wallets={wallets}
        onCancel={close}
        onDone={close}
        onDelete={() => void remove()}
        onMissing={() => (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">{m.entries.notFound}</p>
            <div className="flex justify-end">
              <Button type="button" variant="outline" onClick={close}>
                {m.common.close}
              </Button>
            </div>
          </div>
        )}
      />
    </ResponsiveEntryShell>
  )
}
