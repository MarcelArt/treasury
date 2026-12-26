import { useId, useMemo } from 'react'
import { ArrowLeftRightIcon, BarChart3Icon, InfoIcon } from 'lucide-react'
import { useAllEntries, useWallets } from '#/lib/db/hooks'
import { useI18n } from '#/lib/i18n/i18n'
import { monthKey, monthlySummary, monthSeries, tagBreakdown } from '#/lib/ledger/summary'
import type { Wallet } from '#/lib/ledger/types'
import { useServices } from '#/lib/services'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { Card } from '#/components/ui/card'
import { Checkbox } from '#/components/ui/checkbox'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '#/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { CurrencyCards } from './CurrencyCards'
import { MonthlyBarChart } from './MonthlyBarChart'
import { MonthSwitcher } from './MonthSwitcher'
import { TagBreakdown } from './TagBreakdown'
import { cleanSummarySearch, formatMonth } from './summary-search'
import type { SummarySearch } from './summary-search'

const CHART_MONTHS = 6
const ALL_WALLETS_VALUE = '__all__'

/**
 * `/summary`: one month's income, expense and net per currency, its expenses
 * by tag, and a six-month income/expense chart for one currency. Archived
 * wallets are left out unless `search.archived` brings them back.
 */
export function SummaryScreen({
  search,
  onSearchChange,
}: {
  search: SummarySearch
  onSearchChange: (next: SummarySearch, opts?: { replace?: boolean }) => void
}) {
  const { m, intlLocale } = useI18n()
  const { now } = useServices()
  const entries = useAllEntries()
  const allWallets = useWallets({ includeArchived: true })
  const chartCurrencyId = useId()
  const showArchivedId = useId()

  const showArchived = search.archived === true
  const hasArchived = allWallets?.some((w) => w.archived) ?? false
  // Entries of wallets missing from this list are left out of every figure.
  const wallets = useMemo(
    () => (showArchived ? allWallets : allWallets?.filter((w) => !w.archived)),
    [allWallets, showArchived],
  )

  const currentMonth = monthKey(new Date(now()).toISOString())
  const month = search.month ?? currentMonth
  // An unknown wallet in the URL, or an archived one while they are hidden, falls back to all wallets.
  const walletId = wallets?.some((w) => w.id === search.wallet) ? search.wallet : undefined
  const selectedIsArchived = allWallets?.some((w) => w.id === walletId && w.archived) ?? false

  const data = useMemo(() => {
    if (!entries || !wallets) return null
    const scope = { month, walletId }
    const cards = monthlySummary(entries, wallets, scope)
    const tags = tagBreakdown(entries, wallets, scope)
    const currencies = cards.map((c) => c.currency)
    const chartCurrency =
      search.currency && currencies.includes(search.currency) ? search.currency : (currencies[0] ?? null)
    const series =
      chartCurrency === null
        ? []
        : monthSeries(month, CHART_MONTHS).map((key) => {
            const row = monthlySummary(entries, wallets, { ...scope, month: key }).find(
              (r) => r.currency === chartCurrency,
            )
            return { month: key, income: row?.income ?? 0, expense: row?.expense ?? 0 }
          })
    return { cards, tags, currencies, chartCurrency, series }
  }, [entries, wallets, month, walletId, search.currency])

  function update(patch: Partial<SummarySearch>, opts?: { replace?: boolean }) {
    onSearchChange(cleanSummarySearch({ ...search, ...patch }), opts)
  }

  const monthName = formatMonth(month, intlLocale)

  return (
    <div className="flex min-w-0 flex-col">
      <ScreenHeader title={m.nav.summary} />

      <div className="flex min-w-0 flex-col gap-3 p-3 md:gap-4 md:p-4">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <MonthSwitcher
              month={month}
              currentMonth={currentMonth}
              onChange={(next) => update({ month: next })}
            />
            <WalletPicker
              wallets={wallets ?? []}
              value={walletId}
              onChange={(next) => update({ wallet: next, currency: undefined })}
            />
            {(hasArchived || showArchived) && (
              <label
                htmlFor={showArchivedId}
                className="flex h-9 cursor-pointer items-center gap-2 rounded-md px-1 text-sm text-muted-foreground hover:text-foreground"
              >
                <Checkbox
                  id={showArchivedId}
                  checked={showArchived}
                  onCheckedChange={(checked) =>
                    update(
                      checked === true
                        ? { archived: true }
                        : { archived: undefined, wallet: selectedIsArchived ? undefined : walletId },
                    )
                  }
                />
                {m.summary.showArchived}
              </label>
            )}
          </div>

          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {walletId ? (
              <ArrowLeftRightIcon className="size-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <InfoIcon className="size-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{walletId ? m.summary.transfersIncluded : m.summary.transfersExcluded}</span>
          </p>
        </div>

        {data &&
          (data.cards.length === 0 ? (
            <Card className="items-center justify-center gap-2.5 px-6 py-12 text-center">
              <span
                aria-hidden="true"
                className="grid size-9 place-items-center rounded-lg border border-border bg-muted/60 text-muted-foreground"
              >
                <BarChart3Icon className="size-4" />
              </span>
              <p className="text-sm text-muted-foreground">{m.summary.emptyMonth(monthName)}</p>
            </Card>
          ) : (
            <div className="flex min-w-0 flex-col gap-3 md:gap-4">
              <CurrencyCards cards={data.cards} monthName={monthName} />

              <div
                className={
                  data.tags.length > 0
                    ? 'grid grid-cols-1 items-start gap-3 md:gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]'
                    : 'grid grid-cols-1 items-start gap-3 md:gap-4'
                }
              >
                {data.chartCurrency && (
                  <section aria-labelledby={`${chartCurrencyId}-title`} className="min-w-0">
                    <Card className="gap-3 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 id={`${chartCurrencyId}-title`} className="text-[15px] font-semibold text-foreground">
                          {m.summary.lastSixMonths}
                        </h2>
                        {data.currencies.length > 1 && (
                          <ToggleGroup
                            type="single"
                            variant="outline"
                            size="sm"
                            aria-label={m.summary.chartCurrency}
                            value={data.chartCurrency}
                            onValueChange={(currency) => {
                              if (currency) update({ currency }, { replace: true })
                            }}
                          >
                            {data.currencies.map((c) => (
                              <ToggleGroupItem key={c} value={c}>
                                {c}
                              </ToggleGroupItem>
                            ))}
                          </ToggleGroup>
                        )}
                      </div>
                      <MonthlyBarChart
                        series={data.series}
                        currency={data.chartCurrency}
                        selectedMonth={month}
                        onSelectMonth={(next) => update({ month: next })}
                      />
                    </Card>
                  </section>
                )}

                <TagBreakdown
                  tags={data.tags}
                  expenseByCurrency={new Map(data.cards.map((c) => [c.currency, c.expense]))}
                  month={month}
                  walletId={walletId}
                />
              </div>
            </div>
          ))}
      </div>
    </div>
  )
}

function WalletPicker({
  wallets,
  value,
  onChange,
}: {
  wallets: readonly Wallet[]
  value: string | undefined
  onChange: (walletId: string | undefined) => void
}) {
  const { m } = useI18n()
  const active = wallets.filter((w) => !w.archived)
  const archived = wallets.filter((w) => w.archived)

  return (
    <Select
      value={value ?? ALL_WALLETS_VALUE}
      onValueChange={(next) => onChange(next === ALL_WALLETS_VALUE ? undefined : next)}
    >
      <SelectTrigger aria-label={m.entries.wallet} className="min-w-[168px]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectItem value={ALL_WALLETS_VALUE}>{m.summary.allWallets}</SelectItem>
          {active.map((w) => (
            <SelectItem key={w.id} value={w.id}>
              {w.name} · {w.currency}
            </SelectItem>
          ))}
          {archived.map((w) => (
            <SelectItem key={w.id} value={w.id}>
              {w.name} · {w.currency} ({m.history.archived})
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
