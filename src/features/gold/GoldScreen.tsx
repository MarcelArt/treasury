import { useMemo, useState } from 'react'
import { PlusIcon } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { useAllEntries, useGoldHoldings, useWallets } from '#/lib/db/hooks'
import type { GoldBrand } from '#/lib/gold/types'
import { useLatestGoldPrice } from '#/lib/gold/use-gold-prices'
import { summarizeGoldPortfolio } from '#/lib/gold/valuation'
import { useI18n } from '#/lib/i18n/i18n'
import { GoldHoldingsList } from './GoldHoldingsList'
import type { GoldBrandFilter } from './GoldHoldingsList'
import { GoldPriceCards } from './GoldPriceCards'
import { GoldPriceTableOverlay } from './GoldPriceTableOverlay'
import { GoldSummaryCard } from './GoldSummaryCard'

/**
 * `/gold` portfolio screen:
 * - Portfolio KPI summary (Current value, Invested, Profit/Loss, Weight, Count)
 * - Today's 1g Antam & UBS Buy/Buyback price cards with full denomination Price Table overlay
 * - Filterable holdings list with per-holding P/L and linked wallet indicators
 */
export function GoldScreen() {
  const { m } = useI18n()
  const holdings = useGoldHoldings()
  const allEntries = useAllEntries()
  const allWallets = useWallets({ includeArchived: true })
  const { snapshot, isOfflineFallback, isLoading, isFetching, error, refetch } = useLatestGoldPrice()

  const [brandFilter, setBrandFilter] = useState<GoldBrandFilter>('all')
  const [priceTableBrand, setPriceTableBrand] = useState<GoldBrand | null>(null)

  const summary = useMemo(() => summarizeGoldPortfolio(holdings ?? [], snapshot), [holdings, snapshot])
  const entriesById = useMemo(() => new Map((allEntries ?? []).map((entry) => [entry.id, entry])), [allEntries])
  const walletsById = useMemo(() => new Map((allWallets ?? []).map((wallet) => [wallet.id, wallet])), [allWallets])

  return (
    <div className="flex min-w-0 flex-col">
      <ScreenHeader
        title={m.gold.title}
        actions={
          <Button type="button" size="sm" disabled>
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
    </div>
  )
}
