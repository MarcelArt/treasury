import { useId, useMemo } from 'react'
import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import type { LinkProps } from '@tanstack/react-router'
import { ChevronRightIcon, CoinsIcon, PlusIcon, WalletIcon } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { formatProfitPercent, formatWeightGrams } from '#/features/gold/format'
import { AmountText, PRIVACY_MASK } from '#/features/money/AmountText'
import { PrivacyToggle } from '#/features/shell/PrivacyToggle'
import type { GoldHolding, GoldPriceSnapshot } from '#/lib/gold/types'
import { summarizeGoldPortfolio } from '#/lib/gold/valuation'
import { useI18n } from '#/lib/i18n/i18n'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'

export interface BalanceCardsProps {
  /** Per-currency totals of active wallets, never converted. */
  totals: ReadonlyArray<{ currency: string; total: number }>
  walletCount: number
  goldHoldings: readonly GoldHolding[]
  goldSnapshot: GoldPriceSnapshot | null
  onAddGold: () => void
}

/**
 * The two cards on Home's band: the active balance (one total per currency
 * across active wallets), then the gold assets at buyback value. They stay
 * separate figures. On phones they scroll sideways, with the gold card's edge
 * showing; from tablets up they sit side by side.
 */
export function BalanceCards({ totals, walletCount, goldHoldings, goldSnapshot, onAddGold }: BalanceCardsProps) {
  const { m, intlLocale } = useI18n()
  const { privacyMode } = useDeviceSettings()
  const titleId = useId()

  // IDR leads when present: it is the currency gold is valued in.
  const [lead, ...rest] = useMemo(
    () => [...totals].sort((a, b) => Number(b.currency === 'IDR') - Number(a.currency === 'IDR')),
    [totals],
  )

  const gold = useMemo(() => summarizeGoldPortfolio(goldHoldings, goldSnapshot), [goldHoldings, goldSnapshot])
  const hasGold = gold.itemCount > 0
  const gain = (gold.profit ?? 0) >= 0

  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId} className="sr-only">
        {m.home.portfolio}
      </h2>
      <div className="scroll-row flex snap-x snap-mandatory scroll-px-4 items-stretch gap-3 px-4 md:grid md:grid-cols-2 md:gap-4 md:overflow-visible">
        <BalanceCard
          icon={WalletIcon}
          title={m.home.activeBalance}
          meta={walletCount > 0 ? m.home.walletCount(walletCount) : null}
          action={<PrivacyToggle />}
          footer={{ label: m.home.entryHistory, link: { to: '/history' } }}
        >
          {lead ? (
            <ul className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
              <li className="basis-full">
                <AmountText amount={lead.total} currency={lead.currency} tone="balance" className={FIGURE} />
              </li>
              {rest.map(({ currency, total }) => (
                <li key={currency}>
                  <AmountText amount={total} currency={currency} tone="balance" className="text-[15px] font-semibold" />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{m.home.noTotals}</p>
          )}
        </BalanceCard>

        <BalanceCard
          surface="accent"
          icon={CoinsIcon}
          title={m.gold.title}
          meta={
            !hasGold ? null : privacyMode ? (
              <span data-masked="true" aria-label={m.privacy.maskedLabel}>
                {PRIVACY_MASK}
              </span>
            ) : (
              formatWeightGrams(gold.totalWeightGrams, intlLocale)
            )
          }
          action={hasGold ? <PrivacyToggle className="text-foreground hover:bg-accent md:hidden" /> : null}
          footer={{ label: m.gold.portfolio, link: { to: '/gold' } }}
        >
          {!hasGold ? (
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <p className="min-w-0">
                <span className="block text-[17px] font-semibold">{m.home.noGold}</span>
                <span className="block text-sm">{m.home.noGoldBody}</span>
              </p>
              <Button
                type="button"
                size="sm"
                className="touch-hit bg-foreground text-background hover:bg-foreground/85"
                onClick={onAddGold}
              >
                <PlusIcon data-icon="inline-start" />
                {m.gold.addGold}
              </Button>
            </div>
          ) : gold.currentValue === null ? (
            <p className="text-[17px] font-semibold">{m.gold.pricesUnavailable}</p>
          ) : (
            <>
              <AmountText amount={gold.currentValue} currency="IDR" className={FIGURE} />
              {!privacyMode && gold.profit !== null && gold.profitPercent !== null && (
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px]">
                  {/* The app's own ink pair, on a chip dark enough to carry it on any accent. */}
                  <Badge data-surface="band" data-pl-badge="true" className="bg-background text-foreground tabular-nums">
                    {formatProfitPercent(gold.profitPercent, intlLocale)}
                  </Badge>
                  <span>{gain ? m.gold.profit : m.gold.loss}</span>
                  <AmountText amount={gold.profit} currency="IDR" className="font-semibold" />
                </span>
              )}
            </>
          )}
        </BalanceCard>
      </div>
    </section>
  )
}

/** 28px, stepping down only when a card is too narrow for a long amount. */
const FIGURE = 'text-[length:clamp(1.25rem,8.6cqi,1.75rem)] leading-[1.2] font-semibold tracking-[-0.025em]'

function BalanceCard({
  surface,
  icon: Icon,
  title,
  meta,
  action,
  footer,
  children,
}: {
  surface?: 'accent'
  icon: LucideIcon
  title: string
  meta: ReactNode
  action: ReactNode
  footer: { label: string; link: LinkProps }
  children: ReactNode
}) {
  const id = useId()
  return (
    <section
      aria-labelledby={id}
      data-surface={surface}
      className={cn(
        'flex w-[calc(100%-2.25rem)] flex-none snap-start flex-col rounded-lg md:w-auto',
        surface === 'accent' ? 'bg-background' : 'bg-card text-card-foreground',
      )}
    >
      <div className="flex min-h-11 items-center gap-2 pt-1.5 pr-2.5 pl-4 text-sm">
        <Icon className="size-[18px] flex-none" strokeWidth={1.9} aria-hidden="true" />
        <h3 id={id} className="font-medium whitespace-nowrap">
          {title}
        </h3>
        {meta !== null && (
          <span className="min-w-0 truncate text-muted-foreground tabular-nums">
            <span aria-hidden="true">· </span>
            {meta}
          </span>
        )}
        <span className="ml-auto flex flex-none">{action}</span>
      </div>
      <div className="@container flex flex-1 flex-col gap-1 px-4 pb-3.5">{children}</div>
      <Link
        {...footer.link}
        className="group mx-4 flex min-h-11 items-center justify-between gap-2 border-t border-border text-[14px] font-semibold no-underline"
      >
        {footer.label}
        <ChevronRightIcon
          className="size-[18px] flex-none transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
    </section>
  )
}
