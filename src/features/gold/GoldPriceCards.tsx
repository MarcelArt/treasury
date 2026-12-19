import { useId } from 'react'
import { ChevronRightIcon, RefreshCwIcon, WifiOffIcon } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { Skeleton } from '#/components/ui/skeleton'
import { AmountText } from '#/features/money/AmountText'
import { GOLD_BRANDS } from '#/lib/gold/types'
import type { GoldBrand, GoldPriceSnapshot } from '#/lib/gold/types'
import { useI18n } from '#/lib/i18n/i18n'
import { cn } from '#/lib/utils'
import { formatGoldDateTime, goldBrandLabel } from './format'

export interface GoldPriceCardsProps {
  snapshot: GoldPriceSnapshot | null
  isOfflineFallback: boolean
  isLoading: boolean
  isFetching: boolean
  error: Error | null
  onRefresh: () => void
  onSelectBrand: (brand: GoldBrand) => void
}

/**
 * Today's 1g Antam & UBS Buy/Buyback price cards.
 * Public market rates always stay readable (`allowPrivacy={false}`) even when
 * global Privacy mode is active. Clicking a brand card opens the full
 * denomination price table.
 */
export function GoldPriceCards({
  snapshot,
  isOfflineFallback,
  isLoading,
  isFetching,
  error,
  onRefresh,
  onSelectBrand,
}: GoldPriceCardsProps) {
  const { m, intlLocale } = useI18n()
  const titleId = useId()

  const updatedLabel = snapshot
    ? isOfflineFallback
      ? m.gold.offlineUpdatedAt(formatGoldDateTime(snapshot.retrievedAt, intlLocale))
      : m.gold.updatedAt(formatGoldDateTime(snapshot.retrievedAt, intlLocale))
    : null

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex items-baseline gap-1.5">
          <h2 id={titleId} className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {m.gold.todaysPrices}
          </h2>
          <span className="text-xs text-muted-foreground">· {m.gold.perGram}</span>
        </div>

        <div className="flex items-center gap-1.5">
          {updatedLabel && (
            <span
              className={cn(
                'inline-flex items-center gap-1 text-xs tabular-nums',
                isOfflineFallback ? 'text-expense' : 'text-muted-foreground',
              )}
            >
              {isOfflineFallback && <WifiOffIcon className="size-3 flex-none" aria-hidden="true" />}
              <span>{updatedLabel}</span>
            </span>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="size-7 text-muted-foreground hover:text-foreground"
            aria-label={m.gold.refreshPrices}
            disabled={isFetching}
            onClick={onRefresh}
          >
            <RefreshCwIcon className={cn('size-3.5', isFetching && 'animate-spin')} aria-hidden="true" />
          </Button>
        </div>
      </div>

      {snapshot === null && error ? (
        <Card role="alert" className="flex-row items-center justify-between gap-3 px-3.5 py-3">
          <p className="text-sm text-muted-foreground">{m.gold.pricesLoadFailed}</p>
          <Button type="button" variant="outline" size="sm" onClick={onRefresh}>
            {m.gold.retry}
          </Button>
        </Card>
      ) : snapshot === null && isLoading ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {GOLD_BRANDS.map((brand) => (
            <Card key={brand} className="gap-2.5 p-3.5">
              <Skeleton className="h-4 w-16" />
              <div className="grid grid-cols-2 gap-3">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            </Card>
          ))}
        </div>
      ) : snapshot !== null ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {GOLD_BRANDS.map((brand) => {
            const label = goldBrandLabel(brand, m)
            const buy1g = snapshot.buy[brand]['1']
            const buyback1g = snapshot.buyBack[brand]['1']
            return (
              <button
                key={brand}
                type="button"
                onClick={() => onSelectBrand(brand)}
                className="group flex cursor-pointer flex-col gap-2.5 rounded-lg border border-border bg-card p-3.5 text-left transition-colors hover:bg-accent/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">{label}</span>
                  <span className="inline-flex items-center gap-0.5 text-xs text-muted-foreground group-hover:text-foreground">
                    <span>{m.gold.priceList}</span>
                    <ChevronRightIcon
                      className="size-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-xs text-muted-foreground">{m.gold.buy}</dt>
                    <dd className="text-sm font-semibold text-foreground">
                      {typeof buy1g === 'number' && buy1g > 0 ? (
                        <AmountText amount={Math.round(buy1g * 100)} currency="IDR" allowPrivacy={false} />
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-xs text-muted-foreground">{m.gold.buyback}</dt>
                    <dd className="text-sm font-semibold text-foreground">
                      {typeof buyback1g === 'number' && buyback1g > 0 ? (
                        <AmountText amount={Math.round(buyback1g * 100)} currency="IDR" allowPrivacy={false} />
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </dd>
                  </div>
                </dl>
              </button>
            )
          })}
        </div>
      ) : null}
    </section>
  )
}
