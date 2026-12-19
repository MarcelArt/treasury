import { useId, useMemo } from 'react'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { Skeleton } from '#/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { AmountText } from '#/features/money/AmountText'
import { GOLD_HISTORY_RANGES, goldValueSeries, pointsInRange, pricePerGramSeries } from '#/lib/gold/history'
import type { GoldHistoryRange } from '#/lib/gold/history'
import type { GoldBrand, GoldHolding } from '#/lib/gold/types'
import { useGoldPriceHistory } from '#/lib/gold/use-gold-prices'
import { useI18n } from '#/lib/i18n/i18n'
import { useServices } from '#/lib/services'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { formatGoldDate, formatGoldDateTime, formatProfitPercent, goldBrandLabel } from './format'
import { GoldHistoryChart } from './GoldHistoryChart'
import type { ChartPoint } from './GoldHistoryChart'
import type { GoldChartView } from './gold-search'

const CHART_SKELETON_H = 'h-[260px] md:h-[330px]'

/**
 * Gold › History: the person's gold value against what it cost, or a brand's
 * public buy and buyback price per gram, over a chosen range. Prices come from
 * Treasury's own snapshots (three a day), so the line starts on the day the
 * first snapshot was recorded.
 */
export function GoldHistorySection({
  holdings,
  view,
  range,
  brand,
  onChange,
}: {
  holdings: readonly GoldHolding[]
  view: GoldChartView
  range: GoldHistoryRange
  brand: GoldBrand
  onChange: (next: { chart?: GoldChartView; range?: GoldHistoryRange; brand?: GoldBrand }) => void
}) {
  const { m, intlLocale } = useI18n()
  const { now } = useServices()
  const { privacyMode } = useDeviceSettings()
  const titleId = useId()
  const { snapshots, isLoading, error, refetch, isFetching } = useGoldPriceHistory()
  const hasHoldings = holdings.some((h) => !h.deleted)
  const valueView = view === 'value' && hasHoldings

  const points = useMemo<ChartPoint[]>(() => {
    if (!snapshots) return []
    const series = valueView
      ? goldValueSeries(holdings, snapshots).map((p) => ({ at: p.at, primary: p.value, secondary: p.invested }))
      : pricePerGramSeries(snapshots, brand).map((p) => ({ at: p.at, primary: p.buyback, secondary: p.buy }))
    return pointsInRange(series, range, now())
  }, [snapshots, valueView, holdings, brand, range, now])

  const masked = valueView && privacyMode
  /** Two or more snapshots exist at all, so ranges can matter. */
  const hasHistory = (snapshots?.length ?? 0) >= 2
  const brandName = goldBrandLabel(brand, m)
  const first = points.find((p) => p.primary !== null)

  function readout(point: ChartPoint) {
    if (point.primary === null) return <span className="text-xl font-semibold text-muted-foreground">—</span>
    let change = null
    if (valueView && point.secondary !== null && point.secondary > 0) {
      const profit = point.primary - point.secondary
      change = { amount: profit, percent: (profit / point.secondary) * 100, label: profit >= 0 ? m.gold.profit : m.gold.loss }
    } else if (!valueView && first && first.primary !== null && first.at !== point.at && first.primary > 0) {
      const delta = point.primary - first.primary
      change = {
        amount: delta,
        percent: (delta / first.primary) * 100,
        label: m.gold.changeSince(formatGoldDate(new Date(first.at).toISOString(), intlLocale)),
      }
    }
    return (
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <AmountText
          amount={point.primary}
          currency="IDR"
          allowPrivacy={valueView}
          className="text-xl font-semibold tracking-[-0.015em] text-foreground"
        />
        {change && !masked && (
          <span className="inline-flex flex-wrap items-baseline gap-x-1.5 text-sm">
            <AmountText
              amount={change.amount}
              currency="IDR"
              allowPrivacy={valueView}
              tone={change.amount === 0 ? 'plain' : change.amount > 0 ? 'income' : 'expense'}
              className="font-semibold"
            />
            <span
              className={
                change.amount > 0 ? 'font-medium text-income' : change.amount < 0 ? 'font-medium text-expense' : 'text-muted-foreground'
              }
            >
              ({formatProfitPercent(change.percent, intlLocale)})
            </span>
            <span className="text-muted-foreground">{change.label}</span>
          </span>
        )}
      </div>
    )
  }

  let body
  if (!snapshots && isLoading) {
    body = (
      <div className="flex flex-col gap-3" aria-busy="true">
        <Skeleton className="h-7 w-44" />
        <Skeleton className={`w-full ${CHART_SKELETON_H}`} />
      </div>
    )
  } else if (!snapshots && error) {
    body = (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{m.gold.historyLoadFailed}</p>
        <Button type="button" variant="outline" size="sm" disabled={isFetching} onClick={() => void refetch()}>
          {m.gold.retry}
        </Button>
      </div>
    )
  } else if (points.length < 2) {
    // Too little history at all (production's first days), or just too little in this range.
    const start = snapshots?.[0]
    const message = !start
      ? m.gold.historyEmpty
      : hasHistory
        ? m.gold.historyRangeEmpty
        : m.gold.historyStarts(formatGoldDateTime(start.retrievedAt, intlLocale))
    body = (
      <div className="flex flex-col gap-2">
        {points[0] && readout(points[0])}
        <p className="max-w-[60ch] text-sm text-muted-foreground">{message}</p>
      </div>
    )
  } else {
    body = (
      <GoldHistoryChart
        points={points}
        masked={masked}
        ariaLabel={valueView ? m.gold.chartValueLabel : m.gold.chartPriceLabel(brandName)}
        labels={
          valueView
            ? { primary: m.gold.currentValue, secondary: m.gold.invested, secondaryStyle: 'reference' }
            : { primary: m.gold.buyback, secondary: m.gold.buy, secondaryStyle: 'band' }
        }
        readout={readout}
        className={isFetching && snapshots ? 'opacity-80 transition-opacity' : undefined}
      />
    )
  }

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 id={titleId} className="text-[15px] font-semibold text-foreground">
          {m.gold.history}
        </h2>
        {hasHoldings && (
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            aria-label={m.gold.historyView}
            value={valueView ? 'value' : 'price'}
            onValueChange={(next) => {
              if (next === 'value' || next === 'price') onChange({ chart: next })
            }}
          >
            <ToggleGroupItem value="value" className="touch-hit">
              {m.gold.viewMyGold}
            </ToggleGroupItem>
            <ToggleGroupItem value="price" className="touch-hit">
              {m.gold.viewPerGram}
            </ToggleGroupItem>
          </ToggleGroup>
        )}
      </div>

      {(hasHistory || !valueView) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {hasHistory && (
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              aria-label={m.gold.rangeLabel}
              value={range}
              onValueChange={(next) => {
                const match = GOLD_HISTORY_RANGES.find((r) => r === next)
                if (match) onChange({ range: match })
              }}
            >
              {GOLD_HISTORY_RANGES.map((r) => (
                <ToggleGroupItem
                  key={r}
                  value={r}
                  aria-label={`${m.gold.ranges[r]}, ${m.gold.rangesLong[r]}`}
                  className="touch-hit min-w-11 tabular-nums"
                >
                  {m.gold.ranges[r]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          )}

          {!valueView && (
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              aria-label={m.gold.brand}
              value={brand}
              onValueChange={(next) => {
                if (next === 'antam' || next === 'ubs') onChange({ brand: next })
              }}
            >
              <ToggleGroupItem value="antam" className="touch-hit">
                {m.gold.antam}
              </ToggleGroupItem>
              <ToggleGroupItem value="ubs" className="touch-hit">
                {m.gold.ubs}
              </ToggleGroupItem>
            </ToggleGroup>
          )}
        </div>
      )}

      <Card className="gap-0 px-4 py-3.5 md:px-5 md:py-4">{body}</Card>
    </section>
  )
}
