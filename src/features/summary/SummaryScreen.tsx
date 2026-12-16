import { useId, useMemo } from 'react'
import { useAllEntries, useWallets } from '#/lib/db/hooks'
import { useI18n } from '#/lib/i18n/i18n'
import { monthKey, monthlySummary, monthSeries, tagBreakdown } from '#/lib/ledger/summary'
import type { Wallet } from '#/lib/ledger/types'
import { useServices } from '#/lib/services'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { Icon } from '#/features/ui/Icon'
import { SlideSwitch } from '#/features/ui/SlideSwitch'
import { CurrencyCards } from './CurrencyCards'
import { MonthlyBarChart } from './MonthlyBarChart'
import { MonthSwitcher } from './MonthSwitcher'
import { TagBreakdown } from './TagBreakdown'
import { cleanSummarySearch, formatMonth } from './summary-search'
import type { SummarySearch } from './summary-search'

const CHART_MONTHS = 6

/**
 * /summary: one month's income, expense and net per currency, its expenses
 * by tag, and a six-month income/expense chart for one currency. All wallets
 * leave transfers out; a single wallet counts them (ADR-0004). The month,
 * wallet and chart currency live in the URL.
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
  const wallets = useWallets({ includeArchived: true })
  const chartCurrencyId = useId()

  const currentMonth = monthKey(new Date(now()).toISOString())
  const month = search.month ?? currentMonth
  // An unknown wallet in the URL falls back to all wallets.
  const walletId = wallets?.some((w) => w.id === search.wallet) ? search.wallet : undefined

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
    <div className="md:max-w-[1040px]">
      <ScreenHeader title={m.nav.summary} />

      <div className="mx-4 mt-0.5 flex items-center gap-2 md:mx-6 md:mt-1 md:max-w-[560px]">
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
      </div>

      <p className="mx-5 mt-2.5 flex items-start gap-1.5 text-[13px] text-fg-muted md:mx-6">
        <Icon name={walletId ? 'transfer' : 'alert'} size={15} strokeWidth={2} className="mt-px" />
        <span>{walletId ? m.summary.transfersIncluded : m.summary.transfersExcluded}</span>
      </p>

      {data &&
        (data.cards.length === 0 ? (
          <div className="readout mx-6 mt-7 rounded-plate px-[18px] py-[22px] text-center">
            <p className="text-[15px]">{m.summary.emptyMonth(monthName)}</p>
          </div>
        ) : (
          <div className="min-[62.5rem]:grid min-[62.5rem]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] min-[62.5rem]:items-start min-[62.5rem]:gap-x-2">
            <div>
              <CurrencyCards cards={data.cards} monthName={monthName} />
              {data.chartCurrency && (
                <section
                  aria-labelledby={`${chartCurrencyId}-title`}
                  className="plate mx-4 mt-2.5 rounded-plate px-3.5 pt-3.5 pb-2.5 md:mx-6"
                >
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                    <h2 id={`${chartCurrencyId}-title`} className="text-sm font-semibold text-fg-muted">
                      {m.summary.lastSixMonths}
                    </h2>
                    {data.currencies.length > 1 && (
                      <>
                        <span id={chartCurrencyId} className="sr-only">
                          {m.summary.chartCurrency}
                        </span>
                        <div className="max-w-full" style={{ width: `${data.currencies.length * 64 + 8}px` }}>
                          <SlideSwitch
                            labelledBy={chartCurrencyId}
                            options={data.currencies.map((c) => ({ value: c, label: c }))}
                            value={data.chartCurrency}
                            onChange={(currency) => update({ currency }, { replace: true })}
                          />
                        </div>
                      </>
                    )}
                  </div>
                  <MonthlyBarChart
                    series={data.series}
                    currency={data.chartCurrency}
                    selectedMonth={month}
                    onSelectMonth={(next) => update({ month: next })}
                  />
                </section>
              )}
            </div>
            <TagBreakdown
              tags={data.tags}
              expenseByCurrency={new Map(data.cards.map((c) => [c.currency, c.expense]))}
              month={month}
              walletId={walletId}
            />
          </div>
        ))}
    </div>
  )
}

/**
 * A raised key naming the scope ("All wallets" or one wallet) over a native
 * `<select>`, so phones open their own picker. Archived wallets are listed
 * last, marked as archived.
 */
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
  const selected = wallets.find((w) => w.id === value)

  return (
    <span className="key relative flex h-12 max-w-[46%] min-w-0 items-center gap-1 rounded-tile px-3 text-sm font-semibold has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-2 has-[select:focus-visible]:outline-focus">
      <Icon name="wallets" size={18} />
      <span className="truncate">{selected ? selected.name : m.summary.allWallets}</span>
      <Icon name="chevDown" size={16} />
      <select
        aria-label={m.entries.wallet}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value || undefined)}
        className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0"
      >
        <option value="">{m.summary.allWallets}</option>
        {active.map((w) => (
          <option key={w.id} value={w.id}>
            {w.name} · {w.currency}
          </option>
        ))}
        {archived.map((w) => (
          <option key={w.id} value={w.id}>
            {w.name} · {w.currency} ({m.history.archived})
          </option>
        ))}
      </select>
    </span>
  )
}
