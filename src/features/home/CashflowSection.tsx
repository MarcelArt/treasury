import { useId, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRightIcon } from 'lucide-react'
import { Card } from '#/components/ui/card'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '#/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { AmountText } from '#/features/money/AmountText'
import type { AmountTone } from '#/features/money/AmountText'
import { cleanSummarySearch, formatMonth } from '#/features/summary/summary-search'
import { useI18n } from '#/lib/i18n/i18n'
import { monthKey, monthSeries, monthlyCashflow } from '#/lib/ledger/summary'
import type { Entry, Wallet } from '#/lib/ledger/types'
import { useServices } from '#/lib/services'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'
import { CashflowRing } from './CashflowRing'
import { SectionHeading } from './SectionHeading'
import { CASHFLOW_VIEWS, cashflowSlices, formatShare, sliceColor } from './cashflow'
import type { CashflowSlice, CashflowView } from './cashflow'

const MONTHS_BACK = 12

/**
 * Home's financial notes: one month of all active wallets as a ring, showing
 * income against expense or either of them by tag. Transfers between wallets
 * are left out and currencies are never mixed, so with several currencies the
 * person picks one.
 */
export function CashflowSection({ entries, wallets }: { entries: readonly Entry[]; wallets: readonly Wallet[] }) {
  const { m, intlLocale } = useI18n()
  const { now } = useServices()
  const { privacyMode } = useDeviceSettings()
  const titleId = useId()

  const currentMonth = monthKey(new Date(now()).toISOString())
  const [month, setMonth] = useState(currentMonth)
  const [view, setView] = useState<CashflowView>('cashflow')
  const [pickedCurrency, setPickedCurrency] = useState<string | null>(null)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [hoveredKey, setHoveredKey] = useState<string | null>(null)

  const months = useMemo(() => monthSeries(currentMonth, MONTHS_BACK).reverse(), [currentMonth])
  const flows = useMemo(() => monthlyCashflow(entries, wallets, { month }), [entries, wallets, month])
  const flow =
    flows.find((f) => f.currency === pickedCurrency) ?? flows.find((f) => f.currency === 'IDR') ?? flows.at(0)

  const slices = flow ? cashflowSlices(flow, view) : []
  const whole = slices.reduce((sum, slice) => sum + slice.total, 0)
  const activeKey = hoveredKey ?? selectedKey
  const active = slices.find((slice) => slice.key === activeKey) ?? null

  const viewLabels: Record<CashflowView, string> = {
    cashflow: m.home.cashflow,
    expense: m.entries.expense,
    income: m.entries.income,
  }

  function sliceLabel(slice: CashflowSlice): string {
    if (slice.kind === 'rest') return m.home.otherTags(slice.count)
    if (slice.kind === 'tags') return slice.tags.length > 0 ? slice.tags.join(' + ') : m.summary.untagged
    return m.entries[slice.kind]
  }

  function show(change: () => void) {
    change()
    setSelectedKey(null)
    setHoveredKey(null)
  }

  const toggle = (key: string) => setSelectedKey((current) => (current === key ? null : key))

  const readout: { label: string; amount: number; tone: AmountTone } | null = !flow
    ? null
    : active
      ? { label: sliceLabel(active), amount: active.total, tone: 'plain' }
      : view === 'income'
        ? { label: m.home.totalIncome, amount: flow.income, tone: 'plain' }
        : view === 'expense'
          ? { label: m.home.totalExpense, amount: flow.expense, tone: 'plain' }
          : { label: m.home.net, amount: flow.net, tone: flow.net > 0 ? 'income' : flow.net < 0 ? 'expense' : 'plain' }

  const emptyText =
    flow && view === 'income' ? m.home.noIncome : flow && view === 'expense' ? m.home.noExpense : m.summary.emptyMonth(formatMonth(month, intlLocale))

  return (
    <section aria-labelledby={titleId} className="flex min-w-0 flex-col gap-2">
      <SectionHeading id={titleId} title={m.home.notes} />

      <Card className="@container flex-1 gap-4 p-4">
        <div className="flex flex-col gap-2.5 @lg:flex-row @lg:items-center @lg:justify-between">
          <div className="flex gap-2">
            <Select value={month} onValueChange={(next) => show(() => setMonth(next))}>
              <SelectTrigger aria-label={m.summary.month} className="min-w-0 flex-1 font-medium max-md:h-11! @lg:w-48 @lg:flex-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {months.map((key) => (
                    <SelectItem key={key} value={key}>
                      {formatMonth(key, intlLocale)}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            {flow && flows.length > 1 && (
              <Select value={flow.currency} onValueChange={(next) => show(() => setPickedCurrency(next))}>
                <SelectTrigger aria-label={m.wallets.currency} className="flex-none font-medium max-md:h-11!">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {flows.map(({ currency }) => (
                      <SelectItem key={currency} value={currency}>
                        {currency}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            )}
          </div>
          <ToggleGroup
            type="single"
            variant="outline"
            aria-label={m.home.notes}
            className="w-full @lg:w-auto"
            value={view}
            onValueChange={(next) => {
              if (next) show(() => setView(next as CashflowView))
            }}
          >
            {CASHFLOW_VIEWS.map((key) => (
              <ToggleGroupItem
                key={key}
                value={key}
                className="h-11 flex-1 data-[state=on]:font-semibold md:h-9"
              >
                {viewLabels[key]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="grid flex-1 items-center gap-4 @lg:grid-cols-[232px_minmax(0,1fr)] @lg:gap-8">
          <CashflowRing
            slices={slices.map((slice, i) => ({
              key: slice.key,
              share: slice.total / whole,
              color: sliceColor(slice, i, view),
            }))}
            activeKey={active?.key ?? null}
            onHover={setHoveredKey}
            onSelect={toggle}
          >
            {readout && slices.length > 0 ? (
              <>
                <span className="line-clamp-2 text-[13px] leading-tight font-medium text-balance break-words text-muted-foreground">
                  {readout.label}
                </span>
                <AmountText
                  amount={readout.amount}
                  currency={flow!.currency}
                  tone={readout.tone}
                  className={cn(
                    'font-semibold tracking-[-0.015em]',
                    Math.abs(readout.amount) >= 10_000_000_000 ? 'text-[15px]' : 'text-lg',
                  )}
                />
                {active && !privacyMode && (
                  <span className="text-[13px] text-muted-foreground">{formatShare(active.total / whole, intlLocale)}</span>
                )}
              </>
            ) : (
              <span className="text-sm text-balance text-muted-foreground">{emptyText}</span>
            )}
          </CashflowRing>

          {flow && slices.length > 0 && (
            <ul aria-label={viewLabels[view]} className="flex min-w-0 flex-col">
              {slices.map((slice, i) => (
                <li key={slice.key}>
                  <button
                    type="button"
                    aria-pressed={selectedKey === slice.key}
                    onClick={() => toggle(slice.key)}
                    onPointerEnter={(event) => {
                      if (event.pointerType === 'mouse') setHoveredKey(slice.key)
                    }}
                    onPointerLeave={() => setHoveredKey(null)}
                    className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-md px-2 text-left text-sm transition-colors hover:bg-accent aria-pressed:bg-accent"
                  >
                    <span
                      aria-hidden="true"
                      className="size-3 flex-none rounded-[4px]"
                      style={{ background: sliceColor(slice, i, view) }}
                    />
                    <span className="min-w-0 flex-1 truncate font-medium text-foreground">{sliceLabel(slice)}</span>
                    {!privacyMode && (
                      <span className="flex-none text-[13px] text-muted-foreground">
                        {formatShare(slice.total / whole, intlLocale)}
                      </span>
                    )}
                    <AmountText
                      amount={slice.total}
                      currency={flow.currency}
                      tone={slice.kind === 'income' || slice.kind === 'expense' ? slice.kind : 'plain'}
                      className="flex-none font-semibold"
                    />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="text-[13px] text-muted-foreground">{m.summary.transfersExcluded}</p>
        <div className="-mt-1 -mb-4 flex border-t border-border">
          <Link
            to="/summary"
            search={cleanSummarySearch({
              month: month === currentMonth ? undefined : month,
              currency: flows.length > 1 ? flow?.currency : undefined,
            })}
            className="group flex min-h-11 flex-1 items-center justify-between gap-2 text-[14px] font-semibold no-underline"
          >
            {m.home.cashflowDetails}
            <ChevronRightIcon
              className="size-[18px] flex-none transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>
      </Card>
    </section>
  )
}
