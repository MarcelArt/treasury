import { createContext, useContext, useMemo } from 'react'
import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table'
import { ArrowLeftRightIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import type { Messages } from '#/lib/i18n/messages.en'
import type { Entry, Wallet } from '#/lib/ledger/types'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'
import { AmountText } from '#/features/money/AmountText'
import { useIsDesktop, useIsTablet } from '#/features/shell/use-is-tablet'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '#/components/ui/table'
import { useTransferCounterparts } from './use-transfer-counterparts'

interface CrossWalletRenderContextValue {
  walletsById: ReadonlyMap<string, Wallet>
  counterparts: ReadonlyMap<string, Wallet>
  dateTimeFmt: Intl.DateTimeFormat
  selectedId?: string
  privacyMode: boolean
  m: Messages
  onSelectEntry: (entryId: string) => void
}

const CrossWalletRenderContext = createContext<CrossWalletRenderContextValue | null>(null)

function useCrossWalletContext(): CrossWalletRenderContextValue {
  const ctx = useContext(CrossWalletRenderContext)
  if (!ctx) throw new Error('CrossWalletEntryTable cell rendered outside CrossWalletRenderContext')
  return ctx
}

function DateHeader() {
  return useCrossWalletContext().m.wallets.ledger.date
}

function WalletHeader() {
  return useCrossWalletContext().m.entries.wallet
}

function DescriptionHeader() {
  return useCrossWalletContext().m.entries.description
}

function DebitHeader() {
  return useCrossWalletContext().m.wallets.ledger.debit
}

function CreditHeader() {
  return useCrossWalletContext().m.wallets.ledger.credit
}

function DateCell({ occurredAt }: { occurredAt: string }) {
  const { dateTimeFmt } = useCrossWalletContext()
  return (
    <time dateTime={occurredAt} className="tabular-nums text-muted-foreground whitespace-nowrap">
      {dateTimeFmt.format(new Date(occurredAt))}
    </time>
  )
}

function WalletCell({ walletId }: { walletId: string }) {
  const { walletsById, m } = useCrossWalletContext()
  const wallet = walletsById.get(walletId)
  if (!wallet) return <span className="text-muted-foreground">—</span>
  return (
    <div className="flex items-center gap-1.5 whitespace-nowrap">
      <span className="max-w-[160px] truncate font-medium text-foreground">{wallet.name}</span>
      <Badge variant="outline" className="px-1.5 py-0 text-xs">
        {wallet.currency}
      </Badge>
      {wallet.archived && (
        <Badge variant="secondary" className="px-1.5 py-0 text-xs">
          {m.wallets.archivedTag}
        </Badge>
      )}
    </div>
  )
}

function DescriptionCell({ entry }: { entry: Entry }) {
  const { counterparts, m, selectedId, onSelectEntry } = useCrossWalletContext()
  const otherWallet = entry.transferId !== null ? counterparts.get(entry.id) : undefined
  const transferLabel =
    entry.transferId !== null
      ? otherWallet
        ? entry.kind === 'expense'
          ? m.transfers.toWallet(otherWallet.name)
          : m.transfers.fromWallet(otherWallet.name)
        : m.entries.transfer
      : null

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      <button
        type="button"
        aria-current={selectedId === entry.id ? 'true' : undefined}
        onClick={(event) => {
          event.stopPropagation()
          onSelectEntry(entry.id)
        }}
        className="max-w-[340px] cursor-pointer truncate text-left font-medium text-foreground hover:underline"
      >
        {entry.description}
      </button>
      {transferLabel && (
        <Badge variant="secondary" className="bg-transfer-muted px-1.5 py-0 text-xs text-foreground">
          <ArrowLeftRightIcon className="size-3" aria-hidden="true" />
          <span>{transferLabel}</span>
        </Badge>
      )}
      {entry.tags.map((tag) => (
        <Badge key={tag} variant="outline" className="px-1.5 py-0 text-xs">
          {tag}
        </Badge>
      ))}
    </div>
  )
}

function DebitCell({ entry }: { entry: Entry }) {
  const { walletsById, privacyMode } = useCrossWalletContext()
  if (entry.kind !== 'income') return <span className="text-muted-foreground">—</span>
  const currency = walletsById.get(entry.walletId)?.currency ?? 'IDR'
  return (
    <AmountText
      amount={entry.amount}
      currency={currency}
      tone="plain"
      className={privacyMode ? 'font-medium' : 'font-medium text-income'}
    />
  )
}

function CreditCell({ entry }: { entry: Entry }) {
  const { walletsById, privacyMode } = useCrossWalletContext()
  if (entry.kind !== 'expense') return <span className="text-muted-foreground">—</span>
  const currency = walletsById.get(entry.walletId)?.currency ?? 'IDR'
  return (
    <AmountText
      amount={entry.amount}
      currency={currency}
      tone="plain"
      className={privacyMode ? 'font-medium' : 'font-medium text-expense'}
    />
  )
}

const features = tableFeatures({})
const columnHelper = createColumnHelper<typeof features, Entry>()

/** Stable module-scope 5-column cross-wallet table definition (no cross-wallet Balance column). */
const columns = columnHelper.columns([
  columnHelper.accessor('occurredAt', {
    id: 'date',
    header: DateHeader,
    cell: (info) => <DateCell occurredAt={info.getValue()} />,
  }),
  columnHelper.accessor('walletId', {
    id: 'wallet',
    header: WalletHeader,
    cell: (info) => <WalletCell walletId={info.getValue()} />,
  }),
  columnHelper.accessor('description', {
    id: 'description',
    header: DescriptionHeader,
    cell: (info) => <DescriptionCell entry={info.row.original} />,
  }),
  columnHelper.display({
    id: 'debit',
    header: DebitHeader,
    cell: (info) => <DebitCell entry={info.row.original} />,
  }),
  columnHelper.display({
    id: 'credit',
    header: CreditHeader,
    cell: (info) => <CreditCell entry={info.row.original} />,
  }),
])

const RIGHT_ALIGNED_COLUMNS = new Set(['debit', 'credit'])

export interface CrossWalletEntryTableProps {
  /** Memoized list of entries to display. */
  entries: Entry[]
  wallets: readonly Wallet[]
  totalCount?: number
  selectedId?: string
  onSelectEntry: (entryId: string) => void
  onShowMore?: () => void
}

/**
 * 5-column cross-wallet table (`Date`, `Wallet`, `Description`, `Debit`, `Credit`)
 * built with `@tanstack/react-table` v9 + `shadcn` `<Table>` for Tablet and Desktop.
 * Intentionally omits a `Balance` column because rows span multiple wallets/currencies.
 */
export function CrossWalletEntryTable({
  entries,
  wallets,
  totalCount,
  selectedId,
  onSelectEntry,
  onShowMore,
}: CrossWalletEntryTableProps) {
  const { m, intlLocale } = useI18n()
  const { privacyMode } = useDeviceSettings()
  const counterparts = useTransferCounterparts(entries, wallets)
  const walletsById = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets])

  const dateTimeFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(intlLocale, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
    [intlLocale],
  )

  const renderContext = useMemo<CrossWalletRenderContextValue>(
    () => ({
      walletsById,
      counterparts,
      dateTimeFmt,
      selectedId,
      privacyMode,
      m,
      onSelectEntry,
    }),
    [walletsById, counterparts, dateTimeFmt, selectedId, privacyMode, m, onSelectEntry],
  )

  const table = useTable({
    features,
    columns,
    data: entries,
    getRowId: (row) => row.id,
  })

  const total = totalCount ?? entries.length

  return (
    <CrossWalletRenderContext.Provider value={renderContext}>
      <Card className="gap-0 overflow-hidden py-0">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id} className="bg-muted/40 hover:bg-muted/40">
                {group.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    className={cn(RIGHT_ALIGNED_COLUMNS.has(header.column.id) && 'text-right')}
                  >
                    {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow
                key={row.id}
                data-state={selectedId === row.original.id ? 'selected' : undefined}
                onClick={() => onSelectEntry(row.original.id)}
                className="cursor-pointer"
              >
                {row.getAllCells().map((cell) => (
                  <TableCell
                    key={cell.id}
                    className={cn(RIGHT_ALIGNED_COLUMNS.has(cell.column.id) && 'text-right tabular-nums')}
                  >
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {total > entries.length && onShowMore && (
          <div className="flex items-center justify-center gap-3 border-t border-border bg-card px-3 py-2 text-xs text-muted-foreground">
            <span>{m.history.showingOf(entries.length, total)}</span>
            <Button type="button" variant="outline" size="xs" onClick={onShowMore}>
              {m.history.showMore}
            </Button>
          </div>
        )}
      </Card>
    </CrossWalletRenderContext.Provider>
  )
}

/**
 * Compact stacked entry rows for Phone (`< 768px`) in cross-wallet views
 * (`Home` recent entries and global `/history`).
 */
export function CrossWalletEntryMobileList({
  entries,
  wallets,
  totalCount,
  selectedId,
  onSelectEntry,
  onShowMore,
}: CrossWalletEntryTableProps) {
  const { m, intlLocale } = useI18n()
  const counterparts = useTransferCounterparts(entries, wallets)
  const walletsById = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets])

  const dateTimeFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(intlLocale, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
    [intlLocale],
  )
  // This year's entries leave the year out, so date, wallet and a tag fit on one line.
  const thisYearFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(intlLocale, {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
    [intlLocale],
  )
  const currentYear = new Date().getFullYear()
  const formatWhen = (iso: string) => {
    const date = new Date(iso)
    return (date.getFullYear() === currentYear ? thisYearFmt : dateTimeFmt).format(date)
  }

  const total = totalCount ?? entries.length

  return (
    <div className="flex flex-col gap-2.5">
      <Card className="gap-0 overflow-hidden py-0">
        <ul className="divide-y divide-border">
          {entries.map((entry) => {
            const wallet = walletsById.get(entry.walletId)
            const currency = wallet?.currency ?? 'IDR'
            const otherWallet = entry.transferId !== null ? counterparts.get(entry.id) : undefined
            const transferLabel =
              entry.transferId !== null
                ? otherWallet
                  ? entry.kind === 'expense'
                    ? m.transfers.toWallet(otherWallet.name)
                    : m.transfers.fromWallet(otherWallet.name)
                  : m.entries.transfer
                : null

            return (
              <li key={entry.id}>
                <button
                  type="button"
                  aria-current={selectedId === entry.id ? 'true' : undefined}
                  onClick={() => onSelectEntry(entry.id)}
                  className={cn(
                    'flex min-h-13 w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-muted/50',
                    selectedId === entry.id && 'bg-muted/60',
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">{entry.description}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <time dateTime={entry.occurredAt} className="tabular-nums">
                        {formatWhen(entry.occurredAt)}
                      </time>
                      {wallet && (
                        <Badge variant="outline" className="px-1.5 py-0 text-xs">
                          {wallet.name}
                        </Badge>
                      )}
                      {transferLabel && (
                        <Badge variant="secondary" className="bg-transfer-muted px-1.5 py-0 text-xs text-foreground">
                          <ArrowLeftRightIcon className="size-3" aria-hidden="true" />
                          <span>{transferLabel}</span>
                        </Badge>
                      )}
                      {entry.tags.map((tag) => (
                        <Badge key={tag} variant="outline" className="px-1.5 py-0 text-xs">
                          {tag}
                        </Badge>
                      ))}
                    </span>
                  </span>
                  <AmountText
                    amount={entry.amount}
                    currency={currency}
                    tone={entry.kind}
                    className="flex-none text-sm font-semibold tabular-nums"
                  />
                </button>
              </li>
            )
          })}
        </ul>
      </Card>

      {total > entries.length && onShowMore && (
        <div className="flex flex-col items-center gap-1.5 pt-1">
          <Button type="button" variant="outline" size="sm" onClick={onShowMore}>
            {m.history.showMore}
          </Button>
          <p className="text-xs text-muted-foreground">{m.history.showingOf(entries.length, total)}</p>
        </div>
      )}
    </div>
  )
}

/**
 * Responsive cross-wallet entry view: 5-column `Table` on Tablet/Desktop, stacked rows on Phone.
 * `tableFrom="desktop"` keeps stacked rows on tablets too, for narrow sections such as Home's.
 */
export function CrossWalletEntryView({
  tableFrom = 'tablet',
  ...props
}: CrossWalletEntryTableProps & { tableFrom?: 'tablet' | 'desktop' }) {
  const isTablet = useIsTablet()
  const isDesktop = useIsDesktop()
  const table = tableFrom === 'desktop' ? isDesktop : isTablet
  return table ? <CrossWalletEntryTable {...props} /> : <CrossWalletEntryMobileList {...props} />
}
