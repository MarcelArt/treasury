import { useId } from 'react'
import { Badge } from '#/components/ui/badge'
import { Card } from '#/components/ui/card'
import { AmountText, PRIVACY_MASK } from '#/features/money/AmountText'
import type { GoldPortfolioSummary } from '#/lib/gold/types'
import { useI18n } from '#/lib/i18n/i18n'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'
import { formatProfitPercent, formatWeightGrams } from './format'

export interface GoldSummaryCardProps {
  summary: GoldPortfolioSummary
  hasPrices: boolean
}

/**
 * Compact Direction A portfolio KPI card for `/gold`:
 * Current value, Invested, Profit/Loss Rp & %, Total weight, and Holdings count.
 * Respects global Privacy mode by masking personal figures and suppressing P/L cues.
 */
export function GoldSummaryCard({ summary, hasPrices }: GoldSummaryCardProps) {
  const { m, intlLocale } = useI18n()
  const { privacyMode } = useDeviceSettings()
  const titleId = useId()

  const showProfitBadge =
    !privacyMode && hasPrices && summary.itemCount > 0 && summary.profit !== null && summary.profitPercent !== null
  const isGain = (summary.profit ?? 0) >= 0

  const profitLabel =
    privacyMode || summary.profit === null || summary.itemCount === 0
      ? m.gold.profitLoss
      : summary.profit >= 0
        ? m.gold.profit
        : m.gold.loss

  const profitTone =
    summary.profit === null || summary.profit === 0 ? 'plain' : summary.profit > 0 ? 'income' : 'expense'

  return (
    <section aria-labelledby={titleId}>
      <Card className="gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id={titleId} className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {m.gold.portfolio}
          </h2>
          {showProfitBadge && summary.profitPercent !== null && (
            <Badge
              variant="outline"
              data-pl-badge="true"
              className={cn(
                'tabular-nums',
                isGain
                  ? 'border-income/30 bg-income-muted text-income'
                  : 'border-expense/40 bg-expense-muted text-expense',
              )}
            >
              {formatProfitPercent(summary.profitPercent, intlLocale)}
            </Badge>
          )}
        </div>

        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">{m.gold.currentValue}</span>
          {summary.currentValue !== null ? (
            <AmountText
              amount={summary.currentValue}
              currency="IDR"
              className="text-2xl font-semibold tracking-[-0.02em] text-foreground"
            />
          ) : (
            <span className="text-lg font-semibold text-muted-foreground">{m.gold.pricesUnavailable}</span>
          )}
        </div>

        <dl className="grid grid-cols-2 gap-3 border-t border-border pt-3 sm:grid-cols-4">
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">{m.gold.invested}</dt>
            <dd className="text-sm font-semibold text-foreground">
              <AmountText amount={summary.totalInvested} currency="IDR" />
            </dd>
          </div>

          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">{profitLabel}</dt>
            <dd className="text-sm font-semibold">
              {summary.profit !== null ? (
                <AmountText amount={summary.profit} currency="IDR" tone={profitTone} />
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </dd>
          </div>

          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">{m.gold.totalWeight}</dt>
            <dd className="text-sm font-semibold text-foreground tabular-nums">
              {privacyMode ? (
                <span data-masked="true" aria-label={m.privacy.maskedLabel} className="text-muted-foreground">
                  {PRIVACY_MASK}
                </span>
              ) : (
                formatWeightGrams(summary.totalWeightGrams, intlLocale)
              )}
            </dd>
          </div>

          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">{m.gold.holdings}</dt>
            <dd className="text-sm font-semibold text-foreground tabular-nums">
              {privacyMode ? (
                <span data-masked="true" aria-label={m.privacy.maskedLabel} className="text-muted-foreground">
                  •
                </span>
              ) : (
                String(summary.itemCount)
              )}
            </dd>
          </div>
        </dl>
      </Card>
    </section>
  )
}
