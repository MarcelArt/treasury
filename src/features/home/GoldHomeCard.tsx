import { useId, useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRightIcon, CoinsIcon } from 'lucide-react'
import { Badge } from '#/components/ui/badge'
import { Card } from '#/components/ui/card'
import { formatProfitPercent, formatWeightGrams } from '#/features/gold/format'
import { AmountText, PRIVACY_MASK } from '#/features/money/AmountText'
import type { GoldHolding, GoldPriceSnapshot } from '#/lib/gold/types'
import { summarizeGoldPortfolio } from '#/lib/gold/valuation'
import { useI18n } from '#/lib/i18n/i18n'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'

export interface GoldHomeCardProps {
  holdings: readonly GoldHolding[]
  snapshot: GoldPriceSnapshot | null
}

/**
 * Compact Gold portfolio summary card rendered on Home directly below
 * `TotalsStrip` when the person has at least one active gold holding.
 */
export function GoldHomeCard({ holdings, snapshot }: GoldHomeCardProps) {
  const { m, intlLocale } = useI18n()
  const { privacyMode } = useDeviceSettings()
  const titleId = useId()

  const summary = useMemo(() => summarizeGoldPortfolio(holdings, snapshot), [holdings, snapshot])
  const showProfitBadge =
    !privacyMode && snapshot !== null && summary.profit !== null && summary.profitPercent !== null
  const isGain = (summary.profit ?? 0) >= 0

  return (
    <section aria-labelledby={titleId}>
      <Link to="/gold" className="group block no-underline">
        <Card className="gap-1.5 px-3.5 py-2.5 transition-colors hover:bg-accent/40">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5">
              <CoinsIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <h2 id={titleId} className="text-xs font-medium text-muted-foreground">
                {m.gold.portfolio}
              </h2>
            </span>
            <span className="inline-flex items-center gap-1.5">
              {showProfitBadge && summary.profitPercent !== null && (
                <Badge
                  variant="outline"
                  data-pl-badge="true"
                  className={cn(
                    'px-1.5 py-0 text-xs tabular-nums',
                    isGain
                      ? 'border-income/30 bg-income-muted text-income'
                      : 'border-expense/40 bg-expense-muted text-expense',
                  )}
                >
                  {formatProfitPercent(summary.profitPercent, intlLocale)}
                </Badge>
              )}
              <ChevronRightIcon
                className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            {summary.currentValue !== null ? (
              <AmountText
                amount={summary.currentValue}
                currency="IDR"
                className="text-lg font-semibold tracking-[-0.015em] text-foreground"
              />
            ) : (
              <span className="text-sm font-semibold text-muted-foreground">{m.gold.pricesUnavailable}</span>
            )}
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {privacyMode ? (
                <span data-masked="true" aria-label={m.privacy.maskedLabel}>
                  {PRIVACY_MASK}
                </span>
              ) : (
                formatWeightGrams(summary.totalWeightGrams, intlLocale)
              )}
            </span>
          </div>
        </Card>
      </Link>
    </section>
  )
}
