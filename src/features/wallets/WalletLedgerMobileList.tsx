import { useMemo } from 'react'
import { ArrowLeftRightIcon, CoinsIcon } from 'lucide-react'
import { goldBrandLabel } from '#/features/gold/format'
import type { GoldHolding } from '#/lib/gold/types'
import { formatWeightKey } from '#/lib/gold/valuation'
import { useI18n } from '#/lib/i18n/i18n'
import type { WalletLedgerResult, WalletLedgerRow, WalletLedgerSearch } from '#/lib/ledger/accounting'
import type { Wallet } from '#/lib/ledger/types'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { AmountText } from '#/features/money/AmountText'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'

const EMPTY_LINKED_GOLD: ReadonlyMap<string, GoldHolding> = new Map()

export interface WalletLedgerMobileListProps {
  wallet: Wallet
  ledger: WalletLedgerResult
  rows: readonly WalletLedgerRow[]
  counterparts: ReadonlyMap<string, Wallet>
  linkedGoldByEntryId?: ReadonlyMap<string, GoldHolding>
  search: WalletLedgerSearch
  onSelectEntry: (entryId: string) => void
  onShowMore?: () => void
}

/**
 * Phone (`< 768px`) wallet ledger view: 3-cell period summary strip
 * (`Total debit` | `Total credit` | `Closing balance`), optional subset-filter
 * notice, Brought-forward boundary row, and compact stacked rows showing signed
 * amount over running balance (`—` when subset-filtered).
 */
export function WalletLedgerMobileList({
  wallet,
  ledger,
  rows,
  counterparts,
  linkedGoldByEntryId = EMPTY_LINKED_GOLD,
  search,
  onSelectEntry,
  onShowMore,
}: WalletLedgerMobileListProps) {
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

  const formattedFrom = search.from ? dateOnlyFmt.format(new Date(`${search.from}T12:00:00`)) : ''

  const broughtForwardRow =
    ledger.showBroughtForward && search.from ? (
      <div
        data-slot="brought-forward-row"
        className="flex items-center justify-between gap-3 bg-muted/35 px-3 py-2.5"
      >
        <div className="min-w-0">
          <div className="text-sm font-medium text-foreground">{m.wallets.ledger.broughtForward}</div>
          <div className="text-xs text-muted-foreground">{m.wallets.ledger.priorTo(formattedFrom)}</div>
        </div>
        <AmountText
          amount={ledger.broughtForward}
          currency={wallet.currency}
          tone="balance"
          className="text-sm font-semibold"
        />
      </div>
    ) : null

  return (
    <div className="flex flex-col gap-2.5">
      <div
        data-slot="period-summary"
        className="grid grid-cols-3 divide-x divide-border overflow-hidden rounded-lg border border-border bg-card"
      >
        <div className="flex flex-col gap-0.5 px-2.5 py-2">
          <span className="truncate text-xs text-muted-foreground">{m.wallets.ledger.totalDebit}</span>
          <AmountText
            amount={ledger.totalDebit}
            currency={wallet.currency}
            tone="plain"
            className={privacyMode ? 'text-xs font-semibold' : 'text-xs font-semibold text-income'}
          />
        </div>
        <div className="flex flex-col gap-0.5 px-2.5 py-2">
          <span className="truncate text-xs text-muted-foreground">{m.wallets.ledger.totalCredit}</span>
          <AmountText
            amount={ledger.totalCredit}
            currency={wallet.currency}
            tone="plain"
            className={privacyMode ? 'text-xs font-semibold' : 'text-xs font-semibold text-expense'}
          />
        </div>
        <div className="flex flex-col gap-0.5 px-2.5 py-2">
          <span className="truncate text-xs text-muted-foreground">
            {ledger.hasSubsetFilter ? m.wallets.ledger.filteredNet : m.wallets.ledger.closingBalance}
          </span>
          <AmountText
            amount={ledger.closingBalance}
            currency={wallet.currency}
            tone="balance"
            className="text-xs font-semibold"
          />
        </div>
      </div>

      {ledger.hasSubsetFilter && (
        <p className="rounded-md border border-border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
          {m.wallets.ledger.subsetBalanceNote}
        </p>
      )}

      <Card className="gap-0 overflow-hidden py-0">
        <div className="divide-y divide-border">
          {sort === 'asc' && broughtForwardRow}
          {rows.map((row) => {
            const { entry } = row
            const otherWallet = counterparts.get(entry.id)
            const linkedGold = linkedGoldByEntryId.get(entry.id)
            const transferLabel =
              entry.transferId !== null
                ? otherWallet
                  ? entry.kind === 'expense'
                    ? m.transfers.toWallet(otherWallet.name)
                    : m.transfers.fromWallet(otherWallet.name)
                  : m.entries.transfer
                : null

            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => onSelectEntry(entry.id)}
                className="flex min-h-14 w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">{entry.description}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <time dateTime={entry.occurredAt} className="tabular-nums">
                      {dateTimeFmt.format(new Date(entry.occurredAt))}
                    </time>
                    {linkedGold && (
                      <Badge variant="outline" className="gap-1 px-1.5 py-0 text-xs text-muted-foreground">
                        <CoinsIcon className="size-3" aria-hidden="true" />
                        <span>{`${goldBrandLabel(linkedGold.brand, m)} ${formatWeightKey(linkedGold.weightGrams)}g`}</span>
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
                <span className="flex flex-none flex-col items-end gap-0.5 tabular-nums">
                  <AmountText
                    amount={entry.amount}
                    currency={wallet.currency}
                    tone={entry.kind}
                    className="text-sm font-semibold"
                  />
                  {row.balance !== null ? (
                    <AmountText
                      amount={row.balance}
                      currency={wallet.currency}
                      tone="balance"
                      className={privacyMode || row.balance >= 0 ? 'text-xs text-muted-foreground' : 'text-xs'}
                    />
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </span>
              </button>
            )
          })}
          {sort !== 'asc' && broughtForwardRow}
        </div>
      </Card>

      {ledger.rows.length > rows.length && onShowMore && (
        <div className="flex flex-col items-center gap-1.5 pt-1">
          <Button type="button" variant="outline" size="sm" onClick={onShowMore}>
            {m.history.showMore}
          </Button>
          <p className="text-xs text-muted-foreground">{m.history.showingOf(rows.length, ledger.rows.length)}</p>
        </div>
      )}
    </div>
  )
}
