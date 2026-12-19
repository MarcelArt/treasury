import { createContext, useContext, useMemo } from 'react'
import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table'
import { ArrowDownIcon, ArrowLeftRightIcon, ArrowUpIcon, CoinsIcon } from 'lucide-react'
import { goldBrandLabel } from '#/features/gold/format'
import type { GoldHolding } from '#/lib/gold/types'
import { formatWeightKey } from '#/lib/gold/valuation'
import { useI18n } from '#/lib/i18n/i18n'
import type { Messages } from '#/lib/i18n/messages.en'
import type { WalletLedgerResult, WalletLedgerRow, WalletLedgerSearch } from '#/lib/ledger/accounting'
import type { Wallet } from '#/lib/ledger/types'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'
import { AmountText } from '#/features/money/AmountText'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '#/components/ui/table'

interface TableRenderContextValue {
  wallet: Wallet
  sort: 'asc' | 'desc'
  selectedTags: readonly string[]
  counterparts: ReadonlyMap<string, Wallet>
  linkedGoldByEntryId: ReadonlyMap<string, GoldHolding>
  dateTimeFmt: Intl.DateTimeFormat
  privacyMode: boolean
  m: Messages
  onToggleSort: () => void
  onToggleTag: (tag: string) => void
  onSelectEntry: (entryId: string) => void
}

const TableRenderContext = createContext<TableRenderContextValue | null>(null)

function useTableRenderContext(): TableRenderContextValue {
  const ctx = useContext(TableRenderContext)
  if (!ctx) throw new Error('WalletLedgerTable cell rendered outside TableRenderContext')
  return ctx
}

function DateHeader() {
  const { m, sort, onToggleSort } = useTableRenderContext()
  return (
    <button
      type="button"
      onClick={onToggleSort}
      className="inline-flex items-center gap-1 font-medium text-muted-foreground transition-colors hover:text-foreground"
    >
      <span>{m.wallets.ledger.date}</span>
      {sort === 'asc' ? (
        <ArrowUpIcon className="size-3.5" aria-hidden="true" />
      ) : (
        <ArrowDownIcon className="size-3.5" aria-hidden="true" />
      )}
    </button>
  )
}

function DescriptionHeader() {
  return useTableRenderContext().m.entries.description
}

function TagsHeader() {
  return useTableRenderContext().m.entries.tags
}

function TransferHeader() {
  return useTableRenderContext().m.wallets.ledger.transfer
}

function DebitHeader() {
  return useTableRenderContext().m.wallets.ledger.debit
}

function CreditHeader() {
  return useTableRenderContext().m.wallets.ledger.credit
}

function BalanceHeader() {
  return useTableRenderContext().m.wallets.ledger.balance
}

function DateCell({ occurredAt }: { occurredAt: string }) {
  const { dateTimeFmt } = useTableRenderContext()
  return (
    <time dateTime={occurredAt} className="tabular-nums text-muted-foreground whitespace-nowrap">
      {dateTimeFmt.format(new Date(occurredAt))}
    </time>
  )
}

function DescriptionCell({ row }: { row: WalletLedgerRow }) {
  const { m, linkedGoldByEntryId, onSelectEntry } = useTableRenderContext()
  const linkedGold = linkedGoldByEntryId.get(row.entry.id)
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation()
          onSelectEntry(row.entry.id)
        }}
        className="max-w-[340px] cursor-pointer truncate text-left font-medium text-foreground hover:underline"
      >
        {row.entry.description}
      </button>
      {linkedGold && (
        <Badge variant="outline" className="shrink-0 gap-1 px-1.5 py-0 text-xs text-muted-foreground">
          <CoinsIcon className="size-3" aria-hidden="true" />
          <span>{`${goldBrandLabel(linkedGold.brand, m)} ${formatWeightKey(linkedGold.weightGrams)}g`}</span>
        </Badge>
      )}
    </div>
  )
}

function TagsCell({ tags }: { tags: readonly string[] }) {
  const { selectedTags, onToggleTag } = useTableRenderContext()
  if (tags.length === 0) {
    return <span className="text-muted-foreground">—</span>
  }
  return (
    <div className="flex flex-wrap items-center gap-1">
      {tags.map((tag) => {
        const selected = selectedTags.includes(tag)
        return (
          <Badge key={tag} asChild variant={selected ? 'secondary' : 'outline'} className="cursor-pointer">
            <button
              type="button"
              aria-pressed={selected}
              onClick={(event) => {
                event.stopPropagation()
                onToggleTag(tag)
              }}
            >
              {tag}
            </button>
          </Badge>
        )
      })}
    </div>
  )
}

function TransferCell({ row }: { row: WalletLedgerRow }) {
  const { m, counterparts } = useTableRenderContext()
  const { entry } = row
  if (entry.transferId === null) {
    return <span className="text-muted-foreground">—</span>
  }
  const otherWallet = counterparts.get(entry.id)
  const label = otherWallet
    ? entry.kind === 'expense'
      ? m.transfers.toWallet(otherWallet.name)
      : m.transfers.fromWallet(otherWallet.name)
    : m.entries.transfer
  return (
    <Badge variant="secondary" className="bg-transfer-muted text-foreground">
      <ArrowLeftRightIcon className="size-3" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  )
}

function DebitCell({ debit }: { debit: number }) {
  const { wallet, privacyMode } = useTableRenderContext()
  if (debit <= 0) return <span className="text-muted-foreground">—</span>
  return (
    <AmountText
      amount={debit}
      currency={wallet.currency}
      tone="plain"
      className={privacyMode ? 'font-medium' : 'font-medium text-income'}
    />
  )
}

function CreditCell({ credit }: { credit: number }) {
  const { wallet, privacyMode } = useTableRenderContext()
  if (credit <= 0) return <span className="text-muted-foreground">—</span>
  return (
    <AmountText
      amount={credit}
      currency={wallet.currency}
      tone="plain"
      className={privacyMode ? 'font-medium' : 'font-medium text-expense'}
    />
  )
}

function BalanceCell({ balance }: { balance: number | null }) {
  const { wallet } = useTableRenderContext()
  if (balance === null) return <span className="text-muted-foreground">—</span>
  return (
    <AmountText
      amount={balance}
      currency={wallet.currency}
      tone="balance"
      className="font-semibold"
    />
  )
}

const features = tableFeatures({})
const columnHelper = createColumnHelper<typeof features, WalletLedgerRow>()

/** Stable module-scope columns so TanStack Table v9 never remounts cells on live updates. */
const columns = columnHelper.columns([
  columnHelper.accessor((row) => row.entry.occurredAt, {
    id: 'date',
    header: DateHeader,
    cell: (info) => <DateCell occurredAt={info.getValue()} />,
  }),
  columnHelper.accessor((row) => row.entry.description, {
    id: 'description',
    header: DescriptionHeader,
    cell: (info) => <DescriptionCell row={info.row.original} />,
  }),
  columnHelper.accessor((row) => row.entry.tags, {
    id: 'tags',
    header: TagsHeader,
    cell: (info) => <TagsCell tags={info.getValue()} />,
  }),
  columnHelper.display({
    id: 'transfer',
    header: TransferHeader,
    cell: (info) => <TransferCell row={info.row.original} />,
  }),
  columnHelper.accessor('debit', {
    id: 'debit',
    header: DebitHeader,
    cell: (info) => <DebitCell debit={info.getValue()} />,
  }),
  columnHelper.accessor('credit', {
    id: 'credit',
    header: CreditHeader,
    cell: (info) => <CreditCell credit={info.getValue()} />,
  }),
  columnHelper.accessor('balance', {
    id: 'balance',
    header: BalanceHeader,
    cell: (info) => <BalanceCell balance={info.getValue()} />,
  }),
])

const RIGHT_ALIGNED_COLUMNS = new Set(['debit', 'credit', 'balance'])
const EMPTY_TAGS: readonly string[] = []
const EMPTY_LINKED_GOLD: ReadonlyMap<string, GoldHolding> = new Map()

export interface WalletLedgerTableProps {
  wallet: Wallet
  ledger: WalletLedgerResult
  /** Paginated slice of `ledger.rows` (memoized by caller for stable table data). */
  rows: WalletLedgerRow[]
  counterparts: ReadonlyMap<string, Wallet>
  linkedGoldByEntryId?: ReadonlyMap<string, GoldHolding>
  search: WalletLedgerSearch
  onToggleSort: () => void
  onToggleTag: (tag: string) => void
  onSelectEntry: (entryId: string) => void
  onShowMore?: () => void
}

/**
 * 7-column Accounting-Book table (`Date`, `Description`, `Tags`, `Transfer`,
 * `Debit`, `Credit`, `Balance`) built with `@tanstack/react-table` v9 for
 * Tablet and Desktop (`>= 768px`). Includes the Brought-forward boundary row,
 * subset-filter notice, optional pagination, and pinned Period Summary footer.
 */
export function WalletLedgerTable({
  wallet,
  ledger,
  rows,
  counterparts,
  linkedGoldByEntryId = EMPTY_LINKED_GOLD,
  search,
  onToggleSort,
  onToggleTag,
  onSelectEntry,
  onShowMore,
}: WalletLedgerTableProps) {
  const { m, intlLocale } = useI18n()
  const { privacyMode } = useDeviceSettings()
  const sort = search.sort ?? 'desc'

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
  const dateOnlyFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(intlLocale, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    [intlLocale],
  )

  const renderContext = useMemo<TableRenderContextValue>(
    () => ({
      wallet,
      sort,
      selectedTags: search.tags ?? EMPTY_TAGS,
      counterparts,
      linkedGoldByEntryId,
      dateTimeFmt,
      privacyMode,
      m,
      onToggleSort,
      onToggleTag,
      onSelectEntry,
    }),
    [
      wallet,
      sort,
      search.tags,
      counterparts,
      linkedGoldByEntryId,
      dateTimeFmt,
      privacyMode,
      m,
      onToggleSort,
      onToggleTag,
      onSelectEntry,
    ],
  )

  const table = useTable({
    features,
    columns,
    data: rows,
    getRowId: (row) => row.entry.id,
  })

  const formattedFrom = search.from ? dateOnlyFmt.format(new Date(`${search.from}T12:00:00`)) : ''

  const broughtForwardRow =
    ledger.showBroughtForward && search.from ? (
      <TableRow data-slot="brought-forward-row" className="bg-muted/35 hover:bg-muted/35">
        <TableCell className="tabular-nums text-muted-foreground whitespace-nowrap">{formattedFrom}</TableCell>
        <TableCell colSpan={3} className="text-muted-foreground">
          <span className="font-medium text-foreground">{m.wallets.ledger.broughtForward}</span>
          <span className="ml-2 text-xs text-muted-foreground">{m.wallets.ledger.priorTo(formattedFrom)}</span>
        </TableCell>
        <TableCell className="text-right text-muted-foreground">—</TableCell>
        <TableCell className="text-right text-muted-foreground">—</TableCell>
        <TableCell className="text-right tabular-nums">
          <AmountText
            amount={ledger.broughtForward}
            currency={wallet.currency}
            tone="balance"
            className="font-semibold"
          />
        </TableCell>
      </TableRow>
    ) : null

  return (
    <TableRenderContext.Provider value={renderContext}>
      <Card className="gap-0 overflow-hidden py-0">
        {ledger.hasSubsetFilter && (
          <div className="border-b border-border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
            {m.wallets.ledger.subsetBalanceNote}
          </div>
        )}

        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id} className="bg-muted/40 hover:bg-muted/40">
                {group.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    aria-sort={header.column.id === 'date' ? (sort === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={cn(RIGHT_ALIGNED_COLUMNS.has(header.column.id) && 'text-right')}
                  >
                    {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>

          <TableBody>
            {sort === 'asc' && broughtForwardRow}
            {table.getRowModel().rows.map((row) => (
              <TableRow
                key={row.id}
                data-state={search.entry === row.original.entry.id ? 'selected' : undefined}
                onClick={() => onSelectEntry(row.original.entry.id)}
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
            {sort !== 'asc' && broughtForwardRow}
          </TableBody>
        </Table>

        {ledger.rows.length > rows.length && onShowMore && (
          <div className="flex items-center justify-center gap-3 border-t border-border bg-card px-3 py-2 text-xs text-muted-foreground">
            <span>{m.history.showingOf(rows.length, ledger.rows.length)}</span>
            <Button type="button" variant="outline" size="xs" onClick={onShowMore}>
              {m.history.showMore}
            </Button>
          </div>
        )}

        <div
          data-slot="period-summary"
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-border bg-muted/40 px-3 py-2 text-xs"
        >
          <span className="font-medium text-muted-foreground">{m.history.entryCount(ledger.rows.length)}</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
            {ledger.showBroughtForward && (
              <span className="inline-flex items-center gap-1.5">
                <span className="text-muted-foreground">{m.wallets.ledger.broughtForward}</span>
                <AmountText
                  amount={ledger.broughtForward}
                  currency={wallet.currency}
                  tone="balance"
                  className="font-medium"
                />
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <span className="text-muted-foreground">{m.wallets.ledger.totalDebit}</span>
              <AmountText
                amount={ledger.totalDebit}
                currency={wallet.currency}
                tone="plain"
                className={privacyMode ? 'font-semibold' : 'font-semibold text-income'}
              />
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="text-muted-foreground">{m.wallets.ledger.totalCredit}</span>
              <AmountText
                amount={ledger.totalCredit}
                currency={wallet.currency}
                tone="plain"
                className={privacyMode ? 'font-semibold' : 'font-semibold text-expense'}
              />
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="text-muted-foreground">
                {ledger.hasSubsetFilter ? m.wallets.ledger.filteredNet : m.wallets.ledger.closingBalance}
              </span>
              <AmountText
                amount={ledger.closingBalance}
                currency={wallet.currency}
                tone="balance"
                className="font-semibold"
              />
            </span>
          </div>
        </div>
      </Card>
    </TableRenderContext.Provider>
  )
}
