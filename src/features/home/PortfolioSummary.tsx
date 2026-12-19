import { useId, useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRightIcon, CoinsIcon, WalletIcon } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Badge } from '#/components/ui/badge'
import { formatProfitPercent, formatWeightGrams } from '#/features/gold/format'
import { AmountText, PRIVACY_MASK } from '#/features/money/AmountText'
import type { GoldHolding, GoldPriceSnapshot } from '#/lib/gold/types'
import { summarizeGoldPortfolio } from '#/lib/gold/valuation'
import { useI18n } from '#/lib/i18n/i18n'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'

export interface PortfolioSummaryProps {
  /** Per-currency totals of active wallets, never converted. */
  totals: ReadonlyArray<{ currency: string; total: number }>
  walletCount: number
  goldHoldings: readonly GoldHolding[]
  goldSnapshot: GoldPriceSnapshot | null
}

/**
 * Home's first block: the person's two portfolios as separate figures. Cash is
 * one total per currency across active wallets; Gold is the buyback value of
 * active holdings with its profit or loss. Each half links to its screen.
 */
export function PortfolioSummary({ totals, walletCount, goldHoldings, goldSnapshot }: PortfolioSummaryProps) {
  const { m, intlLocale } = useI18n()
  const { privacyMode } = useDeviceSettings()
  const titleId = useId()
  const cashId = useId()
  const goldId = useId()

  // IDR leads when present: it is the currency gold is valued in.
  const ordered = useMemo(
    () => [...totals].sort((a, b) => Number(b.currency === 'IDR') - Number(a.currency === 'IDR')),
    [totals],
  )
  const [lead, ...rest] = ordered

  const gold = useMemo(() => summarizeGoldPortfolio(goldHoldings, goldSnapshot), [goldHoldings, goldSnapshot])
  const hasGold = gold.itemCount > 0
  const showPl = hasGold && !privacyMode && gold.profit !== null && gold.profitPercent !== null
  const gain = (gold.profit ?? 0) >= 0

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className="sr-only">
        {m.home.portfolio}
      </h2>
      <div className="grid overflow-hidden rounded-lg border border-border bg-card md:grid-cols-2">
        <PortfolioPart
          id={cashId}
          to="/wallets"
          icon={WalletIcon}
          title={m.home.cash}
          meta={walletCount > 0 ? m.home.walletCount(walletCount) : null}
        >
          {lead ? (
            <>
            <ul className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <li className="basis-full">
                <AmountText amount={lead.total} currency={lead.currency} tone="balance" className={FIGURE} />
              </li>
              {rest.map(({ currency, total }) => (
                <li key={currency}>
                  <AmountText
                    amount={total}
                    currency={currency}
                    tone="balance"
                    className="text-lg font-semibold tracking-[-0.01em]"
                  />
                </li>
              ))}
            </ul>
            {rest.length > 0 && <p className="text-xs text-muted-foreground">{m.home.cashHint}</p>}
            </>
          ) : (
            <span className="text-sm text-muted-foreground">{m.home.noTotals}</span>
          )}
        </PortfolioPart>

        <PortfolioPart
          id={goldId}
          to="/gold"
          icon={CoinsIcon}
          title={m.gold.title}
          meta={
            hasGold ? (
              privacyMode ? (
                <span data-masked="true" aria-label={m.privacy.maskedLabel}>
                  {PRIVACY_MASK}
                </span>
              ) : (
                formatWeightGrams(gold.totalWeightGrams, intlLocale)
              )
            ) : null
          }
          className="border-t border-border md:border-t-0 md:border-l"
        >
          {!hasGold ? (
            <span className="flex flex-col gap-0.5">
              <span className="text-base font-semibold text-foreground">{m.home.noGold}</span>
              <span className="text-sm text-muted-foreground">{m.home.noGoldBody}</span>
            </span>
          ) : gold.currentValue === null ? (
            <span className="text-base font-semibold text-muted-foreground">{m.gold.pricesUnavailable}</span>
          ) : (
            <>
              <AmountText amount={gold.currentValue} currency="IDR" className={FIGURE} />
              {showPl && gold.profit !== null && gold.profitPercent !== null && (
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  <Badge
                    variant="outline"
                    data-pl-badge="true"
                    className={cn(
                      'tabular-nums',
                      gain ? 'border-income/30 bg-income-muted text-income' : 'border-expense/40 bg-expense-muted text-expense',
                    )}
                  >
                    {formatProfitPercent(gold.profitPercent, intlLocale)}
                  </Badge>
                  <span className="text-muted-foreground">{gain ? m.gold.profit : m.gold.loss}</span>
                  <AmountText
                    amount={gold.profit}
                    currency="IDR"
                    tone={gold.profit === 0 ? 'plain' : gain ? 'income' : 'expense'}
                    className="font-semibold"
                  />
                </span>
              )}
            </>
          )}
        </PortfolioPart>
      </div>
    </section>
  )
}

const FIGURE = 'text-[28px] leading-[1.15] font-semibold tracking-[-0.025em] md:text-[32px]'

function PortfolioPart({
  id,
  to,
  icon: Icon,
  title,
  meta,
  className,
  children,
}: {
  id: string
  to: '/wallets' | '/gold'
  icon: LucideIcon
  title: string
  meta: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className={cn('relative min-w-0', className)}>
      <Link
        to={to}
        className="group flex h-full min-w-0 flex-col gap-2 px-4 py-3.5 no-underline transition-colors hover:bg-accent/40 md:px-5 md:py-4"
      >
        <span className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          <span className="inline-flex min-w-0 items-center gap-2">
            <Icon className="size-[18px] flex-none" aria-hidden="true" />
            <h3 id={id} className="font-medium text-foreground">
              {title}
            </h3>
            {meta !== null && (
              <span className="truncate tabular-nums">
                <span aria-hidden="true">· </span>
                {meta}
              </span>
            )}
          </span>
          <ChevronRightIcon
            className="size-[18px] flex-none transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
        <span className="flex min-w-0 flex-col gap-1">{children}</span>
      </Link>
    </section>
  )
}
