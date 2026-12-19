import { useId, useLayoutEffect, useRef, useState } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { formatAmount } from '#/lib/money/money'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { PRIVACY_MASK } from '#/features/money/AmountText'
import { formatMonth } from './summary-search'

export interface MonthPoint {
  /** "YYYY-MM" */
  month: string
  /** Hundredths. */
  income: number
  /** Hundredths. */
  expense: number
}

/** Used until the container is measured (and in jsdom, which has no ResizeObserver). */
const DEFAULT_WIDTH = 330
const MIN_WIDTH = 240
/** Room above the 100% guide line for the scale label and selected highlight. */
const TOP_PAD = 20
/** Room under the baseline for the month labels. */
const LABEL_BAND = 30
const BAR_RADIUS = 3
/** A value above zero stays visible however small it is next to the maximum. */
const MIN_BAR_H = 2

function barHeight(value: number, max: number, plotH: number): number {
  if (value <= 0 || max <= 0) return 0
  return Math.max(MIN_BAR_H, (value / max) * plotH)
}

/**
 * Six months of paired income (left) and expense (right) bars for one currency,
 * rendered as a responsive SVG with an accessible summary label, hidden data
 * table, hover readout, and clickable month columns.
 */
export function MonthlyBarChart({
  series,
  currency,
  selectedMonth,
  onSelectMonth,
}: {
  series: readonly MonthPoint[]
  currency: string
  selectedMonth: string
  onSelectMonth: (month: string) => void
}) {
  const { m, intlLocale } = useI18n()
  const { privacyMode } = useDeviceSettings()
  const clipId = `bars${useId().replace(/[^\w-]/g, '')}`
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(DEFAULT_WIDTH)
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null)

  useLayoutEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.max(MIN_WIDTH, Math.round(entry.contentRect.width)))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const max = Math.max(0, ...series.flatMap((p) => [p.income, p.expense]))
  const empty = max === 0
  const isWide = width >= 480
  const plotH = isWide ? 220 : 150
  const columnW = width / Math.max(1, series.length)
  const barW = Math.round(Math.min(28, Math.max(14, columnW * 0.24)))
  const barGap = isWide ? 5 : 3
  const slotMaxW = Math.max(60, barW * 2 + barGap + 24)
  const money = (value: number) => (privacyMode ? PRIVACY_MASK : formatAmount(value, currency, intlLocale))
  const monthValues = (p: MonthPoint) =>
    m.summary.monthValues(formatMonth(p.month, intlLocale), money(p.income), money(p.expense))

  const selected = series.find((p) => p.month === selectedMonth)
  const activePoint = series.find((p) => p.month === (hoveredMonth ?? selectedMonth)) ?? selected
  const range =
    series.length > 0
      ? `${formatMonth(series[0].month, intlLocale)} – ${formatMonth(series[series.length - 1].month, intlLocale)}`
      : ''
  const ariaLabel = `${m.summary.chartLabel(currency)}, ${range}. ${
    empty ? m.summary.chartEmpty : selected ? `${monthValues(selected)}.` : ''
  }`.trim()

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <ul aria-hidden="true" className="flex gap-3 text-xs text-muted-foreground">
          <li className="flex items-center gap-1.5">
            <i className="size-2.5 rounded-[3px] bg-income" />
            {m.entries.income}
          </li>
          <li className="flex items-center gap-1.5">
            <i className="size-2.5 rounded-[3px] bg-expense" />
            {m.entries.expense}
          </li>
        </ul>

        {!empty && activePoint && (
          <div
            aria-hidden="true"
            className="hidden items-center gap-2 text-xs tabular-nums sm:inline-flex"
          >
            <span className="font-medium text-muted-foreground">
              {formatMonth(activePoint.month, intlLocale)}
            </span>
            <span className="text-border">·</span>
            <span className={!privacyMode && activePoint.income > 0 ? 'font-medium text-income' : 'text-muted-foreground'}>
              {money(activePoint.income)}
            </span>
            <span className="text-border">/</span>
            <span className={!privacyMode && activePoint.expense > 0 ? 'font-medium text-expense' : 'text-muted-foreground'}>
              {money(activePoint.expense)}
            </span>
          </div>
        )}
      </div>

      <div ref={box} className="relative mt-2.5">
        <svg
          role="img"
          aria-label={ariaLabel}
          viewBox={`0 ${-TOP_PAD} ${width} ${TOP_PAD + plotH + LABEL_BAND}`}
          className="block h-auto w-full overflow-visible"
        >
          <defs>
            {/* Bars extend below the baseline and are clipped there: rounded tops, square bottoms. */}
            <clipPath id={clipId}>
              <rect x={0} y={-TOP_PAD} width={width} height={TOP_PAD + plotH} />
            </clipPath>
          </defs>

          {!empty && (
            <g aria-hidden="true">
              <line
                x1={0}
                x2={width}
                y1={0.5}
                y2={0.5}
                stroke="var(--color-border)"
                strokeOpacity={0.65}
                strokeDasharray="2 3"
                strokeWidth={1}
              />
              <line
                x1={0}
                x2={width}
                y1={Math.round(plotH / 2) + 0.5}
                y2={Math.round(plotH / 2) + 0.5}
                stroke="var(--color-border)"
                strokeOpacity={0.5}
                strokeDasharray="2 3"
                strokeWidth={1}
              />
              <text x={0} y={-6} className="fill-muted-foreground text-xs tabular-nums">
                {money(max)}
              </text>
            </g>
          )}

          {series.map((p, i) => {
            const center = i * columnW + columnW / 2
            const on = p.month === selectedMonth
            const slotW = Math.min(columnW - 8, slotMaxW)
            const hi = barHeight(p.income, max, plotH)
            const he = barHeight(p.expense, max, plotH)
            const x0 = center - barW - barGap / 2
            return (
              <g key={p.month} data-month={p.month}>
                {on && (
                  <rect
                    x={center - slotW / 2}
                    y={-4}
                    width={slotW}
                    height={plotH + 4}
                    rx={6}
                    fill="var(--muted)"
                    fillOpacity={0.75}
                  />
                )}
                <g clipPath={`url(#${clipId})`}>
                  <rect
                    data-series="income"
                    x={x0}
                    y={plotH - hi}
                    width={barW}
                    height={hi > 0 ? hi + BAR_RADIUS : 0}
                    rx={BAR_RADIUS}
                    fill="var(--color-income)"
                  />
                  <rect
                    data-series="expense"
                    x={x0 + barW + barGap}
                    y={plotH - he}
                    width={barW}
                    height={he > 0 ? he + BAR_RADIUS : 0}
                    rx={BAR_RADIUS}
                    fill="var(--color-expense)"
                  />
                </g>
                <text
                  x={center}
                  y={plotH + 21}
                  textAnchor="middle"
                  className={`text-xs ${on ? 'fill-foreground font-semibold' : 'fill-muted-foreground'}`}
                >
                  {formatMonth(p.month, intlLocale, 'short')}
                </text>
              </g>
            )
          })}
          <line
            x1={0}
            x2={width}
            y1={plotH + 0.5}
            y2={plotH + 0.5}
            stroke="var(--color-border)"
            strokeWidth={1}
          />
        </svg>

        {empty && (
          <p className="absolute inset-x-4 top-[calc(50%-16px)] -translate-y-1/2 text-center text-sm text-muted-foreground">
            {m.summary.chartEmpty}
          </p>
        )}

        {/* Hit areas: a whole month column selects that month. */}
        <div
          className="absolute inset-0 grid"
          style={{ gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))` }}
          onMouseLeave={() => setHoveredMonth(null)}
        >
          {series.map((p) => (
            <button
              key={p.month}
              type="button"
              title={monthValues(p)}
              aria-current={p.month === selectedMonth ? 'true' : undefined}
              onClick={() => onSelectMonth(p.month)}
              onMouseEnter={() => setHoveredMonth(p.month)}
              onFocus={() => setHoveredMonth(p.month)}
              onBlur={() => setHoveredMonth(null)}
              className="cursor-pointer rounded-md transition-colors hover:bg-accent/25 focus-visible:outline-offset-0"
            />
          ))}
        </div>
      </div>

      {/* sr-only on the wrapper: a table ignores the 1px box and would stretch the page. */}
      <div className="sr-only">
        <table>
          <caption>{m.summary.chartLabel(currency)}</caption>
          <thead>
            <tr>
              <th scope="col">{m.summary.month}</th>
              <th scope="col">{m.entries.income}</th>
              <th scope="col">{m.entries.expense}</th>
            </tr>
          </thead>
          <tbody>
            {series.map((p) => (
              <tr key={p.month}>
                <th scope="row">{formatMonth(p.month, intlLocale)}</th>
                <td>{money(p.income)}</td>
                <td>{money(p.expense)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
