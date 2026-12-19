import { useMemo, useRef, useState } from 'react'
import { PlusIcon } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { useAllEntries, useGoldHoldings, useWallets } from '#/lib/db/hooks'
import { useLedger } from '#/lib/db/ledger-context'
import type { GoldBrand, GoldHolding } from '#/lib/gold/types'
import { useLatestGoldPrice } from '#/lib/gold/use-gold-prices'
import { summarizeGoldPortfolio } from '#/lib/gold/valuation'
import { useI18n } from '#/lib/i18n/i18n'
import { AddGoldHoldingOverlay, EditGoldHoldingOverlay, deleteGoldHoldingWithUndo } from './GoldHoldingOverlay'
import { GoldHoldingsList } from './GoldHoldingsList'
import type { GoldBrandFilter } from './GoldHoldingsList'
import { GoldPriceCards } from './GoldPriceCards'
import { GoldPriceTableOverlay } from './GoldPriceTableOverlay'
import { GoldSummaryCard } from './GoldSummaryCard'

/**
 * `/gold` portfolio screen:
 * - Portfolio KPI summary (Current value, Invested, Profit/Loss, Weight, Count)
 * - Today's 1g Antam & UBS Buy/Buyback price cards with full denomination Price Table overlay
 * - Filterable holdings list with per-holding P/L, linked wallet indicators, and Add/Edit/Delete overlays
 */
export function GoldScreen() {
  const { m } = useI18n()
  const { repo } = useLedger()
  const holdings = useGoldHoldings()
  const allEntries = useAllEntries()
  const allWallets = useWallets({ includeArchived: true })
  const { snapshot, isOfflineFallback, isLoading, isFetching, error, refetch } = useLatestGoldPrice()

  const [brandFilter, setBrandFilter] = useState<GoldBrandFilter>('all')
  const [priceTableBrand, setPriceTableBrand] = useState<GoldBrand | null>(null)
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
        actions={
          <Button type="button" size="sm" onClick={() => setAddingGold(true)}>
            <PlusIcon data-icon="inline-start" />
            {m.gold.addGold}
          </Button>
        }
      />

      <div className="flex min-w-0 flex-col gap-4 p-3 md:p-4">
        {holdings && <GoldSummaryCard summary={summary} hasPrices={snapshot !== null} />}

        <GoldPriceCards
          snapshot={snapshot}
          isOfflineFallback={isOfflineFallback}
          isLoading={isLoading}
          isFetching={isFetching}
          error={error}
          onRefresh={() => void refetch()}
          onSelectBrand={setPriceTableBrand}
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
        brand={priceTableBrand}
        snapshot={snapshot}
        isOfflineFallback={isOfflineFallback}
        open={priceTableBrand !== null}
        onOpenChange={(open) => {
          if (!open) setPriceTableBrand(null)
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
