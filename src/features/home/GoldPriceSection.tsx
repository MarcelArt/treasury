import { useId, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRightIcon, RefreshCwIcon, WifiOffIcon } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { Skeleton } from '#/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '#/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { formatGoldDateTime, formatWeightGrams, goldBrandLabel } from '#/features/gold/format'
import { AmountText } from '#/features/money/AmountText'
import { GOLD_BRANDS } from '#/lib/gold/types'
import type { GoldBrand } from '#/lib/gold/types'
import type { UseLatestGoldPriceResult } from '#/lib/gold/use-gold-prices'
import { buildBrandPriceTable } from '#/lib/gold/valuation'
import { useI18n } from '#/lib/i18n/i18n'
import { cn } from '#/lib/utils'
import { HEADING_LINK, SectionHeading } from './SectionHeading'

/** The bars most people buy, sold by both brands. The full list is one tap away. */
const HOME_WEIGHTS: ReadonlySet<number> = new Set([0.5, 1, 2, 5, 10, 25])

/**
 * Home's gold price table: a brand's buy and buyback price for the common
 * weights. Public market prices, so privacy mode leaves them readable.
 */
export function GoldPriceSection({ prices }: { prices: UseLatestGoldPriceResult }) {
  const { m, intlLocale } = useI18n()
  const [brand, setBrand] = useState<GoldBrand>('antam')
  const titleId = useId()
  const { snapshot, isOfflineFallback, isFetching, isLoading, error, refetch } = prices
  const rows = buildBrandPriceTable(brand, snapshot).filter((row) => HOME_WEIGHTS.has(row.weightGrams))

  const updated = snapshot && formatGoldDateTime(snapshot.retrievedAt, intlLocale)

  return (
    <section aria-labelledby={titleId} className="flex min-w-0 flex-col gap-2">
      <SectionHeading id={titleId} title={m.home.goldPrices}>
        <Link
          to="/gold"
          search={{ prices: brand }}
          aria-label={m.gold.brandPriceList(goldBrandLabel(brand, m))}
          className={HEADING_LINK}
        >
          <ChevronRightIcon className="size-5" aria-hidden="true" />
        </Link>
      </SectionHeading>

      <Card className="flex-1 gap-3 pb-0">
        <ToggleGroup
          type="single"
          variant="outline"
          aria-label={m.gold.brand}
          className="mx-4"
          value={brand}
          onValueChange={(next) => {
            if (next) setBrand(next as GoldBrand)
          }}
        >
          {GOLD_BRANDS.map((key) => (
            <ToggleGroupItem
              key={key}
              value={key}
              className="h-11 px-5 md:h-9"
            >
              {goldBrandLabel(key, m)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        {snapshot === null && error ? (
          <p role="alert" className="px-4 py-6 text-sm text-muted-foreground">
            {m.gold.pricesLoadFailed}
          </p>
        ) : snapshot === null && isLoading ? (
          <div className="flex flex-col gap-3 px-4 py-2" aria-hidden="true">
            {[...HOME_WEIGHTS].map((weight) => (
              <Skeleton key={weight} className="h-5 w-full" />
            ))}
          </div>
        ) : (
          <Table aria-labelledby={titleId}>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">{m.gold.weight}</TableHead>
                <TableHead className="text-right">{m.gold.buy}</TableHead>
                <TableHead className="pr-4 text-right">{m.gold.buyback}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.weightKey}>
                  <TableCell className="py-2.5 pl-4 font-semibold">{formatWeightGrams(row.weightGrams, intlLocale)}</TableCell>
                  <PriceCell amount={row.buyPriceHundredths} />
                  <PriceCell amount={row.buybackPriceHundredths} className="pr-4" />
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        <div className="mt-auto flex min-h-12 items-center justify-between gap-2 border-t border-border pr-2.5 pl-4">
          <p
            className={cn(
              'inline-flex min-w-0 items-center gap-1.5 text-[13px]',
              isOfflineFallback ? 'text-expense' : 'text-muted-foreground',
            )}
          >
            {isOfflineFallback && <WifiOffIcon className="size-3.5 flex-none" aria-hidden="true" />}
            {updated === null
              ? m.gold.pricesUnavailable
              : isOfflineFallback
                ? m.gold.offlineUpdatedAt(updated)
                : m.gold.updatedAt(updated)}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="touch-hit text-muted-foreground hover:text-foreground"
            aria-label={m.gold.refreshPrices}
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            <RefreshCwIcon className={cn(isFetching && 'motion-safe:animate-spin')} aria-hidden="true" />
          </Button>
        </div>
      </Card>
    </section>
  )
}

function PriceCell({ amount, className }: { amount: number; className?: string }) {
  return (
    <TableCell className={cn('py-2.5 text-right', className)}>
      {amount > 0 ? (
        <AmountText amount={amount} currency="IDR" allowPrivacy={false} />
      ) : (
        <span className="text-muted-foreground">—</span>
      )}
    </TableCell>
  )
}
