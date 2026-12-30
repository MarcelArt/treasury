import { useMemo, useRef, useState } from 'react'
import { PlusIcon } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { useAllEntries, useGoldHoldings, useWallets } from '#/lib/db/hooks'
import { useLedger } from '#/lib/db/ledger-context'
import type { GoldHolding } from '#/lib/gold/types'
import { useLatestGoldPrice } from '#/lib/gold/use-gold-prices'
import { summarizeGoldPortfolio } from '#/lib/gold/valuation'
import { useI18n } from '#/lib/i18n/i18n'
import { AddGoldHoldingOverlay, EditGoldHoldingOverlay, deleteGoldHoldingWithUndo } from './GoldHoldingOverlay'
import { GoldHistorySection } from './GoldHistorySection'
import { GoldHoldingsList } from './GoldHoldingsList'
import type { GoldBrandFilter } from './GoldHoldingsList'
import { GoldPriceCards } from './GoldPriceCards'
import { GoldPriceTableOverlay } from './GoldPriceTableOverlay'
import { GoldSummaryCard } from './GoldSummaryCard'
import type { GoldSearch } from './gold-search'

/**
 * `/gold` portfolio screen:
 * - Portfolio KPI summary (Current value, Invested, Profit/Loss, Weight, Count)
 * - History chart: the person's gold value against what it cost, or a brand's price per gram (URL-backed)
 * - Today's 1g Antam & UBS Buy/Buyback price cards with full denomination Price Table overlay (`?prices=`)
 * - Filterable holdings list with per-holding P/L, linked wallet indicators, and Add/Edit/Delete overlays
 */
export function GoldScreen({
  search: searchProp,
  onSearchChange: onSearchChangeProp,
}: {
  search?: GoldSearch
  onSearchChange?: (next: GoldSearch, opts?: { replace?: boolean }) => void
} = {}) {
  // The route passes URL state; without it (tests, previews) the screen keeps its own.
  const [localSearch, setLocalSearch] = useState<GoldSearch>({})
  const search = onSearchChangeProp ? (searchProp ?? {}) : localSearch
  const onSearchChange = onSearchChangeProp ?? ((next: GoldSearch) => setLocalSearch(next))
  const { m } = useI18n()
  const { repo } = useLedger()
  const holdings = useGoldHoldings()
  const allEntries = useAllEntries()
  const allWallets = useWallets({ includeArchived: true })
  const { snapshot, isOfflineFallback, isLoading, isFetching, error, refetch } = useLatestGoldPrice()

  const [brandFilter, setBrandFilter] = useState<GoldBrandFilter>('all')
  const [addingGold, setAddingGold] = useState(false)
  const [editingHoldingId, setEditingHoldingId] = useState<string | null>(null)
  const deletingIds = useRef(new Set<string>())

  const summary = useMemo(() => summarizeGoldPortfolio(holdings ?? [], snapshot), [holdings, snapshot])
  const entriesById = useMemo(() => new Map((allEntries ?? []).map((entry) => [entry.id, entry])), [allEntries])
  const walletsById = useMemo(() => new Map((allWallets ?? []).map((wallet) => [wallet.id, wallet])), [allWallets])

  async function handleDeleteHolding(holding: GoldHolding) {
    if (deletingIds.current.has(holding.id)) return
    deletingIds.current.add(holding.id)
    try {
      await deleteGoldHoldingWithUndo(repo, holding.id, m)
    } finally {
      deletingIds.current.delete(holding.id)
    }
  }

  return (
    <div className="flex min-w-0 flex-col">
      <ScreenHeader
        title={m.gold.title}
        back="/"
        actions={
          <Button type="button" size="sm" className="touch-hit" onClick={() => setAddingGold(true)}>
            <PlusIcon data-icon="inline-start" />
            <span className="max-[350px]:sr-only">{m.gold.addGold}</span>
          </Button>
        }
      />

      <div className="flex min-w-0 flex-col gap-4 p-4">
        {holdings && <GoldSummaryCard summary={summary} hasPrices={snapshot !== null} />}

        {holdings && (
          <GoldHistorySection
            holdings={holdings}
            view={search.chart ?? 'value'}
            range={search.range ?? '3m'}
            brand={search.brand ?? 'antam'}
            onChange={(next) => onSearchChange({ ...search, ...next }, { replace: true })}
          />
        )}

        <GoldPriceCards
          snapshot={snapshot}
          isOfflineFallback={isOfflineFallback}
          isLoading={isLoading}
          isFetching={isFetching}
          error={error}
          onRefresh={() => void refetch()}
          onSelectBrand={(brand) => onSearchChange({ ...search, prices: brand })}
        />

        {holdings && (
          <GoldHoldingsList
            holdings={holdings}
            snapshot={snapshot}
            entriesById={entriesById}
            walletsById={walletsById}
            brandFilter={brandFilter}
            onBrandFilterChange={setBrandFilter}
            onAdd={() => setAddingGold(true)}
            onEdit={(holding) => setEditingHoldingId(holding.id)}
            onDelete={(holding) => void handleDeleteHolding(holding)}
          />
        )}
      </div>

      <GoldPriceTableOverlay
        brand={search.prices ?? null}
        snapshot={snapshot}
        isOfflineFallback={isOfflineFallback}
        open={search.prices !== undefined}
        onOpenChange={(open) => {
          if (!open) onSearchChange({ ...search, prices: undefined }, { replace: true })
        }}
      />

      <AddGoldHoldingOverlay open={addingGold} onOpenChange={setAddingGold} />

      <EditGoldHoldingOverlay
        holdingId={editingHoldingId ?? undefined}
        open={editingHoldingId !== null}
        onOpenChange={(open) => {
          if (!open) setEditingHoldingId(null)
        }}
      />
    </div>
  )
}
