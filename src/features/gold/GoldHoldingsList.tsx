import { useId, useMemo } from 'react'
import { CoinsIcon, PencilIcon, PlusIcon, Trash2Icon, WalletIcon } from 'lucide-react'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { AmountText, PRIVACY_MASK } from '#/features/money/AmountText'
import type { GoldBrand, GoldHolding, GoldPriceSnapshot } from '#/lib/gold/types'
import { evaluateHolding } from '#/lib/gold/valuation'
import { useI18n } from '#/lib/i18n/i18n'
import type { Entry, Wallet } from '#/lib/ledger/types'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'
import { formatGoldDateTime, formatProfitPercent, formatWeightGrams, goldBrandLabel } from './format'

export type GoldBrandFilter = 'all' | GoldBrand

export interface GoldHoldingsListProps {
  holdings: readonly GoldHolding[]
  snapshot: GoldPriceSnapshot | null
  entriesById: ReadonlyMap<string, Entry>
  walletsById: ReadonlyMap<string, Wallet>
  brandFilter: GoldBrandFilter
  onBrandFilterChange: (filter: GoldBrandFilter) => void
  onAdd?: () => void
  onEdit?: (holding: GoldHolding) => void
  onDelete?: (holding: GoldHolding) => void
}

/**
 * Filterable list of active gold holdings sorted newest `purchasedAt` first,
 * displaying brand, weight, purchase timestamp, optional note, linked wallet
 * badge, buy price, current buyback value (with extrapolated indicator), and
 * profit/loss Rp + %.
 */
export function GoldHoldingsList({
  holdings,
  snapshot,
  entriesById,
  walletsById,
  brandFilter,
  onBrandFilterChange,
  onAdd,
  onEdit,
  onDelete,
}: GoldHoldingsListProps) {
  const { m, intlLocale } = useI18n()
  const { privacyMode } = useDeviceSettings()
  const titleId = useId()

  const sortedAndFiltered = useMemo(() => {
    const filtered = brandFilter === 'all' ? [...holdings] : holdings.filter((h) => h.brand === brandFilter)
    return filtered.sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt) || b.id.localeCompare(a.id))
  }, [holdings, brandFilter])

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h2 id={titleId} className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {m.gold.holdings}
          </h2>
          {holdings.length > 0 && (
            <span className="text-xs text-muted-foreground tabular-nums">
              {privacyMode ? (
                <span data-masked="true" aria-label={m.privacy.maskedLabel}>
                  •
                </span>
              ) : (
                m.gold.holdingCount(sortedAndFiltered.length)
              )}
            </span>
          )}
        </div>

        {holdings.length > 0 && (
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            aria-label={m.gold.brand}
            value={brandFilter}
            onValueChange={(next) => {
              if (next === 'all' || next === 'antam' || next === 'ubs') {
                onBrandFilterChange(next)
              }
            }}
          >
            <ToggleGroupItem value="all">{m.gold.allBrands}</ToggleGroupItem>
            <ToggleGroupItem value="antam">{m.gold.antam}</ToggleGroupItem>
            <ToggleGroupItem value="ubs">{m.gold.ubs}</ToggleGroupItem>
          </ToggleGroup>
        )}
      </div>

      {holdings.length === 0 ? (
        <Card className="items-center gap-2.5 p-6 text-center">
          <span
            aria-hidden="true"
            className="grid size-9 place-items-center rounded-lg border border-border bg-muted/60 text-muted-foreground"
          >
            <CoinsIcon className="size-4" />
          </span>
          <h3 className="text-base font-semibold text-foreground">{m.gold.emptyTitle}</h3>
          <p className="max-w-[42ch] text-sm text-muted-foreground">{m.gold.emptyBody}</p>
          <Button type="button" size="sm" className="mt-1" disabled={!onAdd} onClick={onAdd}>
            <PlusIcon data-icon="inline-start" />
            {m.gold.addGold}
          </Button>
        </Card>
      ) : sortedAndFiltered.length === 0 ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">{m.gold.noMatch}</Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {sortedAndFiltered.map((holding) => {
            const valuation = evaluateHolding(holding, snapshot)
            const linkedEntry = holding.linkedEntryId ? entriesById.get(holding.linkedEntryId) : undefined
            const linkedWallet = linkedEntry ? walletsById.get(linkedEntry.walletId) : undefined
            const profitLabel =
              privacyMode || valuation.profit === null
                ? m.gold.profitLoss
                : valuation.profit >= 0
                  ? m.gold.profit
                  : m.gold.loss
            const profitTone =
              valuation.profit === null || valuation.profit === 0
                ? 'plain'
                : valuation.profit > 0
                  ? 'income'
                  : 'expense'
            const isGain = (valuation.profit ?? 0) >= 0

            return (
              <li key={holding.id}>
                <Card className="gap-2.5 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                      <Badge variant="secondary" className="px-1.5 py-0 text-xs">
                        {goldBrandLabel(holding.brand, m)}
                      </Badge>
                      <span className="text-sm font-semibold text-foreground tabular-nums">
                        {privacyMode ? (
                          <span data-masked="true" aria-label={m.privacy.maskedLabel} className="text-muted-foreground">
                            {PRIVACY_MASK}
                          </span>
                        ) : (
                          formatWeightGrams(holding.weightGrams, intlLocale)
                        )}
                      </span>
                      <time
                        dateTime={holding.purchasedAt}
                        className="text-xs text-muted-foreground tabular-nums"
                      >
                        {formatGoldDateTime(holding.purchasedAt, intlLocale)}
                      </time>
                    </div>

                    <div className="flex flex-none items-center gap-0.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="size-7 text-muted-foreground hover:text-foreground"
                        aria-label={m.gold.edit}
                        disabled={!onEdit}
                        onClick={() => onEdit?.(holding)}
                      >
                        <PencilIcon className="size-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="size-7 text-muted-foreground hover:text-destructive"
                        aria-label={m.gold.delete}
                        disabled={!onDelete}
                        onClick={() => onDelete?.(holding)}
                      >
                        <Trash2Icon className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>

                  {(holding.note || linkedWallet) && (
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      {holding.note && <p className="text-xs text-muted-foreground">{holding.note}</p>}
                      {linkedWallet && (
                        <Badge variant="outline" className="gap-1 px-1.5 py-0 text-xs text-muted-foreground">
                          <WalletIcon className="size-3" aria-hidden="true" />
                          <span>{m.gold.linkedToWallet(linkedWallet.name)}</span>
                        </Badge>
                      )}
                    </div>
                  )}

                  <dl className="grid grid-cols-3 gap-2.5 border-t border-border/70 pt-2.5">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <dt className="text-xs text-muted-foreground">{m.gold.buyPrice}</dt>
                      <dd className="text-xs font-semibold text-foreground sm:text-sm">
                        <AmountText amount={holding.buyPrice} currency="IDR" />
                      </dd>
                    </div>

                    <div className="flex min-w-0 flex-col gap-0.5">
                      <dt className="text-xs text-muted-foreground">{m.gold.buyback}</dt>
                      <dd className="flex flex-wrap items-baseline gap-1 text-xs font-semibold text-foreground sm:text-sm">
                        {valuation.currentValue !== null ? (
                          <>
                            <AmountText amount={valuation.currentValue} currency="IDR" />
                            {valuation.method === 'extrapolated' && !privacyMode && (
                              <span
                                title={m.gold.estimatedFromOneGram}
                                className="text-[11px] font-normal text-muted-foreground"
                              >
                                {m.gold.estimatedShort}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </dd>
                    </div>

                    <div className="flex min-w-0 flex-col gap-0.5">
                      <dt className="text-xs text-muted-foreground">{profitLabel}</dt>
                      <dd className="flex flex-wrap items-center gap-1 text-xs font-semibold sm:text-sm">
                        {valuation.profit !== null ? (
                          <>
                            <AmountText amount={valuation.profit} currency="IDR" tone={profitTone} />
                            {!privacyMode && valuation.profitPercent !== null && (
                              <Badge
                                variant="outline"
                                data-pl-badge="true"
                                className={cn(
                                  'px-1.5 py-0 text-[11px] tabular-nums',
                                  isGain
                                    ? 'border-income/30 bg-income-muted text-income'
                                    : 'border-expense/40 bg-expense-muted text-expense',
                                )}
                              >
                                {formatProfitPercent(valuation.profitPercent, intlLocale)}
                              </Badge>
                            )}
                          </>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                </Card>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
