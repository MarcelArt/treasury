import { useId, useLayoutEffect, useRef, useState } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { formatAmount } from '#/lib/money/money'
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
/** Plot height: the y scale runs from 0 at the baseline to the series maximum at the top. */
const PLOT_H = 150
const TOP_PAD = 8
/** Room under the baseline for the month labels. */
const LABEL_BAND = 30
const BAR_W = 15
const BAR_GAP = 3
const BAR_RADIUS = 3
/** A value above zero stays visible however small it is next to the maximum. */
const MIN_BAR_H = 2
const SELECTED_MAX_W = 60

function barHeight(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0
  return Math.max(MIN_BAR_H, (value / max) * PLOT_H)
}

/**
 * DESIGN.md "BarChart": six months of paired income (left) and expense
 * (right) bars for one currency, as a hand-drawn SVG. Its viewBox follows the
 * measured width, so labels stay 12px at any size.
 *
 * Colour is not the only cue: income is always the left bar and the legend
 * lists it first. The SVG is one `role="img"` with a summarizing label; a
 * visually hidden table holds every number, and each month column is a button
 * (named with its values, which pointers see as a tooltip) that selects it.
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
  const clipId = `bars${useId().replace(/[^\w-]/g, '')}`
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(DEFAULT_WIDTH)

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
  const columnW = width / Math.max(1, series.length)
  const money = (value: number) => formatAmount(value, currency, intlLocale)
  const monthValues = (p: MonthPoint) => m.summary.monthValues(formatMonth(p.month, intlLocale), money(p.income), money(p.expense))

  const selected = series.find((p) => p.month === selectedMonth)
  const range =
    series.length > 0
      ? `${formatMonth(series[0].month, intlLocale)} – ${formatMonth(series[series.length - 1].month, intlLocale)}`
      : ''
  const ariaLabel = `${m.summary.chartLabel(currency)}, ${range}. ${
    empty ? m.summary.chartEmpty : selected ? `${monthValues(selected)}.` : ''
  }`.trim()

  return (
    <div>
      <ul aria-hidden="true" className="flex gap-3 text-[13px] text-fg-muted">
        <li className="flex items-center gap-[5px]">
          <i className="size-2.5 rounded-[3px] bg-income" />
          {m.entries.income}
        </li>
        <li className="flex items-center gap-[5px]">
          <i className="size-2.5 rounded-[3px] bg-expense" />
          {m.entries.expense}
        </li>
      </ul>

      <div ref={box} className="relative mt-1">
        <svg
          role="img"
          aria-label={ariaLabel}
          viewBox={`0 ${-TOP_PAD} ${width} ${TOP_PAD + PLOT_H + LABEL_BAND}`}
          className="block h-auto w-full overflow-visible"
        >
          <defs>
            {/* Bars extend below the baseline and are clipped there: rounded tops, square bottoms. */}
            <clipPath id={clipId}>
              <rect x={0} y={-TOP_PAD} width={width} height={TOP_PAD + PLOT_H} />
            </clipPath>
          </defs>
          {series.map((p, i) => {
            const center = i * columnW + columnW / 2
            const on = p.month === selectedMonth
            const slotW = Math.min(columnW - 6, SELECTED_MAX_W)
            const hi = barHeight(p.income, max)
            const he = barHeight(p.expense, max)
            const x0 = center - BAR_W - BAR_GAP / 2
            return (
              <g key={p.month} data-month={p.month}>
                {on && (
                  <rect
                    x={center - slotW / 2}
                    y={-TOP_PAD + 2}
                    width={slotW}
                    height={TOP_PAD + PLOT_H + 2}
                    rx={8}
                    fill="var(--slot)"
                  />
                )}
                <g clipPath={`url(#${clipId})`}>
                  <rect
                    data-series="income"
                    x={x0}
                    y={PLOT_H - hi}
                    width={BAR_W}
                    height={hi > 0 ? hi + BAR_RADIUS : 0}
                    rx={BAR_RADIUS}
                    fill="var(--color-income)"
                  />
                  <rect
                    data-series="expense"
                    x={x0 + BAR_W + BAR_GAP}
                    y={PLOT_H - he}
                    width={BAR_W}
                    height={he > 0 ? he + BAR_RADIUS : 0}
                    rx={BAR_RADIUS}
                    fill="var(--color-expense)"
                  />
                </g>
                <text
                  x={center}
                  y={PLOT_H + 21}
                  textAnchor="middle"
                  className={`text-xs ${on ? 'fill-fg font-bold' : 'fill-fg-muted'}`}
                >
                  {formatMonth(p.month, intlLocale, 'short')}
                </text>
              </g>
            )
          })}
          <line
            x1={0}
            x2={width}
            y1={PLOT_H + 0.5}
            y2={PLOT_H + 0.5}
            stroke="var(--color-border)"
            strokeWidth={1}
          />
        </svg>

        {empty && (
          <p className="absolute inset-x-4 top-[calc(50%-20px)] -translate-y-1/2 text-center text-sm text-fg-muted">
            {m.summary.chartEmpty}
          </p>
        )}

        {/* Hit areas: a whole month column selects that month. */}
        <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))` }}>
          {series.map((p) => (
            <button
              key={p.month}
              type="button"
              title={monthValues(p)}
              aria-current={p.month === selectedMonth ? 'true' : undefined}
              onClick={() => onSelectMonth(p.month)}
              className="rounded-[10px] hover:shadow-[inset_0_0_0_1px_var(--color-border)] focus-visible:outline-offset-0"
            />
          ))}
        </div>
      </div>

      <table className="sr-only">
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
  )
}
