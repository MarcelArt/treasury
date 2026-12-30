import { useId, useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  ArchiveIcon,
  ArchiveRestoreIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronsUpDownIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { useEntries, useLinkedGoldHoldingsByEntryId, useWallet, useWallets } from '#/lib/db/hooks'
import { useLedger } from '#/lib/db/ledger-context'
import type { GoldHolding } from '#/lib/gold/types'
import { cleanWalletLedgerSearch, computeWalletLedger } from '#/lib/ledger/accounting'
import type { WalletLedgerSearch } from '#/lib/ledger/accounting'
import { collectTags } from '#/lib/ledger/tags'
import type { Wallet } from '#/lib/ledger/types'
import { useServices } from '#/lib/services'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'
import { AddEntryOverlay, EditEntryOverlay } from '#/features/entries/EntryOverlay'
import { localDayKey } from '#/features/entries/occurred-at'
import { useTransferCounterparts } from '#/features/entries/use-transfer-counterparts'
import { AmountText } from '#/features/money/AmountText'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { useIsTablet } from '#/features/shell/use-is-tablet'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '#/components/ui/tooltip'
import { WalletExportDialog } from './WalletExportDialog'
import { WalletFilterBar } from './WalletFilterBar'
import { WalletForm } from './WalletForm'
import { WalletLedgerMobileList } from './WalletLedgerMobileList'
import { WalletLedgerTable } from './WalletLedgerTable'

export const LEDGER_PAGE_SIZE = 100
const EMPTY_LINKED_GOLD: ReadonlyMap<string, GoldHolding> = new Map()

/**
 * Full-width wallet accounting-book screen (`/wallets/$walletId`):
 * - A `ScreenHeader` with the phone/tablet wallet switcher and, from tablets up, currency and
 *   archived badges, inline live balance, Edit / Archive / Delete and `+ Add entry`.
 *   Phones put the balance, archived badge and those actions on a strip below it.
 * - Wallet-scoped `+ Add entry` (hidden when archived), a floating button on phones.
 * - URL-backed date-range and search/type/tag filters (`WalletFilterBar`), with
 *   Export to Excel (`WalletExportDialog`) once the wallet has entries.
 * - 7-column accounting `Table` on Tablet/Desktop (`>= 768px`) or compact
 *   stacked running-balance list on Phone (`< 768px`), paginated by 100 rows.
 * - URL-driven `AddEntryOverlay` (`?add=`) and `EditEntryOverlay` (`?entry=`).
 */
export function WalletDetail({
  walletId,
  search,
  onSearchChange,
  onDeleted,
}: {
  walletId: string
  search?: WalletLedgerSearch
  onSearchChange?: (next: WalletLedgerSearch, opts?: { replace?: boolean }) => void
  onDeleted?: () => void
}) {
  const { m } = useI18n()
  const { repo } = useLedger()
  const { now } = useServices()
  const isTablet = useIsTablet()
  const { privacyMode } = useDeviceSettings()
  const wallet = useWallet(walletId)
  const entries = useEntries(walletId)
  const wallets = useWallets({ includeArchived: true })
  const linkedGold = useLinkedGoldHoldingsByEntryId()

  // Fallback local search state when mounted standalone without route search wiring.
  const [localSearch, setLocalSearch] = useState<WalletLedgerSearch>({})
  const currentSearch = search ?? localSearch

  function updateSearch(next: WalletLedgerSearch, opts?: { replace?: boolean }) {
    const cleaned = cleanWalletLedgerSearch(next)
    if (onSearchChange) onSearchChange(cleaned, opts)
    else setLocalSearch(cleaned)
  }

  const [editing, setEditing] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const titleId = useId()
  const hintId = useId()

  // Changing wallet, filters, or sort resets pagination back to 100; opening overlays does not.
  const filterKey = JSON.stringify([
    walletId,
    currentSearch.from ?? null,
    currentSearch.to ?? null,
    currentSearch.type ?? null,
    currentSearch.tags ?? null,
    currentSearch.q ?? null,
    currentSearch.sort ?? 'desc',
  ])
  const [limit, setLimit] = useState(LEDGER_PAGE_SIZE)
  const [lastFilterKey, setLastFilterKey] = useState(filterKey)
  if (filterKey !== lastFilterKey) {
    setLastFilterKey(filterKey)
    setLimit(LEDGER_PAGE_SIZE)
  }

  const ledger = useMemo(
    () => computeWalletLedger(entries ?? [], walletId, currentSearch),
    [entries, walletId, currentSearch],
  )
  const shownRows = useMemo(() => ledger.rows.slice(0, limit), [ledger.rows, limit])
  const shownEntries = useMemo(() => shownRows.map((row) => row.entry), [shownRows])
  const counterparts = useTransferCounterparts(shownEntries, wallets ?? [])
  const walletTags = useMemo(() => collectTags(entries ?? []), [entries])

  if (wallet === undefined || entries === undefined) return null
  if (wallet === null) return <WalletNotFound />

  const hasEntries = entries.length > 0
  const activeWallets = (wallets ?? []).filter((w) => !w.archived)
  const today = localDayKey(new Date(now()).toISOString())
  const sort = currentSearch.sort ?? 'desc'

  const toggleSort = () => updateSearch({ ...currentSearch, sort: sort === 'asc' ? 'desc' : 'asc' })

  const toggleTag = (tag: string) => {
    const existing = currentSearch.tags ?? []
    const nextTags = existing.includes(tag) ? existing.filter((t) => t !== tag) : [...existing, tag]
    updateSearch({ ...currentSearch, tags: nextTags })
  }

  const resetFilters = () => updateSearch({ add: currentSearch.add, entry: currentSearch.entry })

  const walletSwitcher = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="touch-hit size-8 flex-none text-muted-foreground hover:text-foreground lg:hidden"
          aria-label={m.wallets.switchWallet}
        >
          <ChevronsUpDownIcon className="size-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-52">
        {activeWallets.map((item) => (
          <DropdownMenuItem key={item.id} asChild>
            <Link to="/wallets/$walletId" params={{ walletId: item.id }} className="flex items-center justify-between gap-2 no-underline">
              <span className="truncate font-medium">{item.name}</span>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span>{item.currency}</span>
                {item.id === wallet.id && <CheckIcon className="size-3.5 text-foreground" aria-hidden="true" />}
              </span>
            </Link>
          </DropdownMenuItem>
        ))}
        {activeWallets.length > 0 && <DropdownMenuSeparator />}
        <DropdownMenuItem asChild>
          <Link to="/wallets" className="no-underline">
            <ChevronLeftIcon className="size-4" aria-hidden="true" />
            <span>{m.wallets.backToWallets}</span>
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const balanceBlock = (
    <div role="region" aria-label={m.wallets.balance} className="inline-flex min-w-0 items-center gap-1.5">
      <AmountText
        amount={ledger.walletBalance}
        currency={wallet.currency}
        tone="balance"
        className={isTablet ? 'text-[17px] font-semibold' : 'text-2xl font-semibold tracking-[-0.02em]'}
      />
      {ledger.walletBalance < 0 && !privacyMode && (
        <Badge variant="outline" className="border-expense/40 bg-expense-muted text-expense">
          <AlertTriangleIcon className="size-3" aria-hidden="true" />
          {m.wallets.belowZero}
        </Badge>
      )}
    </div>
  )

  const archivedBadge = wallet.archived && <Badge variant="secondary">{m.wallets.archivedTag}</Badge>

  const deleteButton = hasEntries ? (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-disabled="true"
          aria-describedby={hintId}
          onClick={() => {}}
          className="touch-hit cursor-not-allowed opacity-50"
        >
          <Trash2Icon className="size-3.5" aria-hidden="true" />
          <span>{m.common.delete}</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{m.wallets.deleteHint}</TooltipContent>
    </Tooltip>
  ) : (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="touch-hit text-destructive hover:bg-destructive/10 hover:text-destructive"
      onClick={() => setConfirmingDelete(true)}
    >
      <Trash2Icon className="size-3.5" aria-hidden="true" />
      <span>{m.common.delete}</span>
    </Button>
  )

  const manageActions = (
    <div className="flex flex-wrap items-center gap-1.5 md:flex-nowrap">
      <Button type="button" variant="outline" size="sm" className="touch-hit" onClick={() => setEditing(true)}>
        <PencilIcon className="size-3.5" aria-hidden="true" />
        <span>{m.wallets.edit}</span>
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="touch-hit"
        onClick={() => void repo.updateWallet(wallet.id, { archived: !wallet.archived })}
      >
        {wallet.archived ? (
          <ArchiveRestoreIcon className="size-3.5" aria-hidden="true" />
        ) : (
          <ArchiveIcon className="size-3.5" aria-hidden="true" />
        )}
        <span>{wallet.archived ? m.wallets.unarchive : m.wallets.archive}</span>
      </Button>
      {deleteButton}
      {hasEntries && (
        <span id={hintId} className="sr-only">
          {m.wallets.deleteHint}
        </span>
      )}
    </div>
  )

  const openAddEntry = () => updateSearch({ ...currentSearch, add: 'expense' })
  const floatingAdd = !isTablet && !wallet.archived

  return (
    <article aria-labelledby={titleId} className="flex min-w-0 flex-col">
      <ScreenHeader
        title={wallet.name}
        titleId={titleId}
        back="/wallets"
        leading={walletSwitcher}
        meta={
          isTablet && (
            <div className="flex min-w-0 items-center gap-1.5">
              <Badge variant="outline">{wallet.currency}</Badge>
              {archivedBadge}
              <span aria-hidden="true" className="mx-1 h-4 w-px flex-none bg-border" />
              {balanceBlock}
            </div>
          )
        }
        actions={
          isTablet && (
            <>
              {manageActions}
              {!wallet.archived && (
                <Button type="button" size="sm" onClick={openAddEntry}>
                  <PlusIcon data-icon="inline-start" />
                  {m.nav.add}
                </Button>
              )}
            </>
          )
        }
      />

      {/* `data-fab` lifts toasts clear of the button (Toaster). */}
      {floatingAdd && (
        <Button
          type="button"
          size="icon"
          data-fab=""
          aria-label={m.nav.add}
          className="fixed right-4 bottom-[calc(76px+var(--sa-bottom))] z-30 size-14 rounded-lg shadow-[0_8px_20px_-6px_rgb(0_0_0/0.45),0_2px_5px_rgb(0_0_0/0.2)] transition-[background-color,scale] duration-150 hover:bg-[color-mix(in_oklab,var(--primary),var(--primary-foreground)_10%)] active:scale-95"
          onClick={openAddEntry}
        >
          <PlusIcon className="size-[26px]" aria-hidden="true" />
        </Button>
      )}

      {!isTablet && (
        <div
          data-surface="band"
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 bg-background px-4 pb-4"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            {balanceBlock}
            {archivedBadge}
          </div>
          {manageActions}
        </div>
      )}

      {/* With the floating button, the last row can scroll clear above it. */}
      <div className={cn('flex min-w-0 flex-col gap-3 p-4', floatingAdd && 'pb-13')}>
        {wallet.archived && (
          <p className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            {m.wallets.archivedReadOnly}
          </p>
        )}

        <WalletFilterBar
          search={currentSearch}
          tags={walletTags}
          today={today}
          matchCount={ledger.rows.length}
          onSearchChange={updateSearch}
          onExport={hasEntries ? () => setExporting(true) : undefined}
        />

        {!hasEntries ? (
          <Card className="p-6 text-center text-sm text-muted-foreground">{m.wallets.noEntries}</Card>
        ) : ledger.rows.length === 0 && !ledger.showBroughtForward ? (
          <Card className="items-center gap-3 p-6 text-center">
            <p className="text-sm text-muted-foreground">{m.history.noMatch}</p>
            <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
              {m.history.clearAll}
            </Button>
          </Card>
        ) : isTablet ? (
          <WalletLedgerTable
            wallet={wallet}
            ledger={ledger}
            rows={shownRows}
            counterparts={counterparts}
            linkedGoldByEntryId={linkedGold ?? EMPTY_LINKED_GOLD}
            search={currentSearch}
            onToggleSort={toggleSort}
            onToggleTag={toggleTag}
            onSelectEntry={(id) => updateSearch({ ...currentSearch, entry: id })}
            onShowMore={() => setLimit((n) => n + LEDGER_PAGE_SIZE)}
          />
        ) : (
          <WalletLedgerMobileList
            wallet={wallet}
            ledger={ledger}
            rows={shownRows}
            counterparts={counterparts}
            linkedGoldByEntryId={linkedGold ?? EMPTY_LINKED_GOLD}
            search={currentSearch}
            onSelectEntry={(id) => updateSearch({ ...currentSearch, entry: id })}
            onShowMore={() => setLimit((n) => n + LEDGER_PAGE_SIZE)}
          />
        )}
      </div>

      {editing && <WalletForm wallet={wallet} onClose={() => setEditing(false)} />}
      {exporting && (
        <WalletExportDialog wallet={wallet} entries={entries} today={today} onClose={() => setExporting(false)} />
      )}
      {confirmingDelete && (
        <DeleteWalletDialog wallet={wallet} onClose={() => setConfirmingDelete(false)} onDeleted={onDeleted} />
      )}

      <AddEntryOverlay
        wallet={wallet}
        wallets={wallets ?? [wallet]}
        kind={currentSearch.add ?? 'expense'}
        open={Boolean(currentSearch.add) && !wallet.archived}
        onKindChange={(nextKind) => updateSearch({ ...currentSearch, add: nextKind }, { replace: true })}
        onOpenChange={(open) => {
          if (!open) updateSearch({ ...currentSearch, add: undefined }, { replace: true })
        }}
      />

      <EditEntryOverlay
        entryId={currentSearch.entry}
        open={Boolean(currentSearch.entry)}
        onOpenChange={(open) => {
          if (!open) updateSearch({ ...currentSearch, entry: undefined }, { replace: true })
        }}
      />
    </article>
  )
}

/** "Delete “Name”?" for an empty wallet. The repository refuses if an entry arrived meanwhile. */
function DeleteWalletDialog({
  wallet,
  onClose,
  onDeleted,
}: {
  wallet: Wallet
  onClose: () => void
  onDeleted?: () => void
}) {
  const { m } = useI18n()
  const { repo } = useLedger()
  const busy = useRef(false)
  const [failed, setFailed] = useState(false)

  async function confirm() {
    if (busy.current) return
    busy.current = true
    setFailed(false)
    try {
      await repo.deleteWallet(wallet.id)
      onDeleted?.()
    } catch {
      setFailed(true)
    } finally {
      busy.current = false
    }
  }

  const close = () => {
    if (!busy.current) onClose()
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <DialogContent role="alertdialog" className="p-4 sm:max-w-[400px]" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle className="break-words">{m.wallets.deleteTitle(wallet.name)}</DialogTitle>
          <DialogDescription>{m.wallets.deleteBody}</DialogDescription>
        </DialogHeader>
        {failed && (
          <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-destructive">
            <AlertCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{m.wallets.deleteFailed}</span>
          </p>
        )}
        <DialogFooter className="pt-1">
          <Button type="button" variant="outline" onClick={close}>
            {m.common.cancel}
          </Button>
          <Button type="button" variant="destructive" onClick={() => void confirm()}>
            <Trash2Icon data-icon="inline-start" />
            {m.common.delete}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function WalletNotFound() {
  const { m } = useI18n()
  return (
    <div className="flex min-w-0 flex-col">
      <ScreenHeader title={m.nav.wallets} />
      <div className="p-4">
        <Card className="items-center gap-3 p-6 text-center">
          <p className="text-sm text-muted-foreground">{m.wallets.notFound}</p>
          <Button asChild variant="outline" size="sm" className={cn('no-underline')}>
            <Link to="/wallets">
              <ChevronLeftIcon data-icon="inline-start" />
              {m.wallets.backToWallets}
            </Link>
          </Button>
        </Card>
      </div>
    </div>
  )
}
