import { useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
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
import { UNDO_DELETE_MS } from '#/features/entries/EntryOverlay'
import { toast } from '#/features/feedback/toast-store'
import { useIsTablet } from '#/features/shell/use-is-tablet'
import { useEntry, useGoldHolding, useWallets } from '#/lib/db/hooks'
import { useLedger } from '#/lib/db/ledger-context'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import type { GoldHolding } from '#/lib/gold/types'
import { useI18n } from '#/lib/i18n/i18n'
import type { Messages } from '#/lib/i18n/messages.en'
import type { Wallet } from '#/lib/ledger/types'
import { GoldHoldingForm } from './GoldHoldingForm'

/**
 * Deletes a gold holding (and its linked wallet expense, if any) and presents
 * an Undo toast that restores both atomically.
 */
export async function deleteGoldHoldingWithUndo(
  repo: LedgerRepo,
  holdingId: string,
  m: Messages,
): Promise<boolean> {
  try {
    const { undo } = await repo.deleteGoldHolding(holdingId)
    toast.show({
      message: m.gold.deletedToast,
      action: {
        label: m.toast.undo,
        onAction: () => {
          void undo().catch(() => void toast.show({ message: m.gold.undoFailed }))
        },
      },
      durationMs: UNDO_DELETE_MS,
    })
    return true
  } catch {
    toast.show({ message: m.gold.deleteFailed })
    return false
  }
}

/**
 * Responsive overlay shell: centered compact `Dialog` (`max-w-[460px]`) on
 * Tablet/Desktop (`>= 768px`) and bottom `Drawer` with safe-area padding on
 * Phone (`< 768px`).
 */
function ResponsiveGoldShell({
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
        <DialogContent className="max-h-[90dvh] overflow-y-auto p-4 sm:max-w-[460px]">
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
 * Responsive Add Gold Holding overlay (`Dialog` on Tablet/Desktop, bottom
 * `Drawer` on Phone). Offers active IDR wallets for optional expense linking.
 */
export function AddGoldHoldingOverlay({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  if (!open) return null
  return <AddGoldHoldingOverlayBody open={open} onOpenChange={onOpenChange} />
}

function AddGoldHoldingOverlayBody({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { m } = useI18n()
  const wallets = useWallets()
  const idrWallets = useMemo(() => (wallets ?? []).filter((w) => w.currency === 'IDR'), [wallets])
  const close = () => onOpenChange(false)

  if (wallets === undefined) return null

  return (
    <ResponsiveGoldShell
      open={open}
      onOpenChange={onOpenChange}
      title={m.gold.addTitle}
      description={m.gold.emptyBody}
    >
      <GoldHoldingForm idrWallets={idrWallets} onCancel={close} onDone={close} />
    </ResponsiveGoldShell>
  )
}

/**
 * Responsive Edit Gold Holding overlay. Loads the holding, its linked wallet
 * entry (if any), and IDR wallets (including the currently linked wallet even
 * if archived). Supports editing, linking/unlinking, and deleting with Undo.
 */
export function EditGoldHoldingOverlay({
  holdingId,
  open,
  onOpenChange,
}: {
  holdingId: string | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  if (!open || !holdingId) return null
  return <EditGoldHoldingOverlayLoader holdingId={holdingId} open={open} onOpenChange={onOpenChange} />
}

function EditGoldHoldingOverlayLoader({
  holdingId,
  open,
  onOpenChange,
}: {
  holdingId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { m } = useI18n()
  const holding = useGoldHolding(holdingId)
  const wallets = useWallets({ includeArchived: true })
  const [leavingId, setLeavingId] = useState<string | null>(null)
  const close = () => onOpenChange(false)

  if (leavingId === holdingId || holding === undefined || wallets === undefined) return null

  if (!holding) {
    return (
      <ResponsiveGoldShell
        open={open}
        onOpenChange={onOpenChange}
        title={m.gold.editTitle}
        description={m.gold.notFound}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">{m.gold.notFound}</p>
          <div className="flex justify-end">
            <Button type="button" variant="outline" onClick={close}>
              {m.common.close}
            </Button>
          </div>
        </div>
      </ResponsiveGoldShell>
    )
  }

  const onDeleted = () => {
    setLeavingId(holdingId)
    onOpenChange(false)
  }

  if (holding.linkedEntryId !== null) {
    return (
      <LinkedGoldHoldingEntryLoader
        key={`${holding.id}:${holding.linkedEntryId}`}
        holding={holding}
        linkedEntryId={holding.linkedEntryId}
        wallets={wallets}
        open={open}
        onOpenChange={onOpenChange}
        onDeleted={onDeleted}
      />
    )
  }

  const idrWallets = wallets.filter((w) => w.currency === 'IDR' && !w.archived)
  return (
    <EditGoldHoldingOverlayBody
      key={holding.id}
      holding={holding}
      linkedWalletId={null}
      idrWallets={idrWallets}
      open={open}
      onOpenChange={onOpenChange}
      onDeleted={onDeleted}
    />
  )
}

function LinkedGoldHoldingEntryLoader({
  holding,
  linkedEntryId,
  wallets,
  open,
  onOpenChange,
  onDeleted,
}: {
  holding: GoldHolding
  linkedEntryId: string
  wallets: readonly Wallet[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted: () => void
}) {
  const linkedEntry = useEntry(linkedEntryId)
  if (linkedEntry === undefined) return null

  const linkedWalletId = linkedEntry ? linkedEntry.walletId : null
  const idrWallets = wallets.filter((w) => w.currency === 'IDR' && (!w.archived || w.id === linkedWalletId))

  return (
    <EditGoldHoldingOverlayBody
      key={holding.id}
      holding={holding}
      linkedWalletId={linkedWalletId}
      idrWallets={idrWallets}
      open={open}
      onOpenChange={onOpenChange}
      onDeleted={onDeleted}
    />
  )
}

function EditGoldHoldingOverlayBody({
  holding,
  linkedWalletId,
  idrWallets,
  open,
  onOpenChange,
  onDeleted,
}: {
  holding: GoldHolding
  linkedWalletId: string | null
  idrWallets: readonly Wallet[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted: () => void
}) {
  const { m } = useI18n()
  const { repo } = useLedger()
  const busy = useRef(false)
  const close = () => onOpenChange(false)

  async function remove() {
    if (busy.current) return
    busy.current = true
    try {
      const ok = await deleteGoldHoldingWithUndo(repo, holding.id, m)
      if (ok) onDeleted()
    } finally {
      busy.current = false
    }
  }

  return (
    <ResponsiveGoldShell
      open={open}
      onOpenChange={onOpenChange}
      title={m.gold.editTitle}
      description={m.gold.emptyBody}
    >
      <GoldHoldingForm
        holding={holding}
        linkedWalletId={linkedWalletId}
        idrWallets={idrWallets}
        onCancel={close}
        onDone={close}
        onDelete={remove}
      />
    </ResponsiveGoldShell>
  )
}
