import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react'
import { AmountText, PRIVACY_MASK } from '#/features/money/AmountText'
import { useI18n } from '#/lib/i18n/i18n'
import { formatAmount } from '#/lib/money/money'
import { cn } from '#/lib/utils'
import { formatGoldDateTime } from './format'

export interface ChartPoint {
  /** Epoch ms. */
  at: number
  /** The leading series (gold value, or buyback price), in hundredths. */
  primary: number | null
  /** The comparison series (invested, or buy price), in hundredths. */
  secondary: number | null
}

export interface ChartSeriesLabels {
  primary: string
  secondary: string
  /** `reference` draws the secondary series dashed (a cost basis), `band` shades the gap to it (a spread). */
  secondaryStyle: 'reference' | 'band'
}

/** Used until the container is measured (and in jsdom, which has no ResizeObserver). */
const DEFAULT_WIDTH = 340
const MIN_WIDTH = 240
const TOP_PAD = 10
const AXIS_BAND = 26
const Y_GUTTER = 52

const compactFormatters = new Map<string, Intl.NumberFormat>()
function compact(hundredths: number, locale: string): string {
  let formatter = compactFormatters.get(locale)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { notation: 'compact', maximumSignificantDigits: 3 })
    compactFormatters.set(locale, formatter)
  }
  return formatter.format(hundredths / 100)
}

/** Three to five round gridline values covering [min, max]. */
function niceTicks(min: number, max: number): number[] {
  const span = max - min
  const rough = span / 3
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((f) => f * magnitude).find((s) => span / s <= 4) ?? 10 * magnitude
  const ticks: number[] = []
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) ticks.push(v)
  return ticks
}

/** SVG path through the non-null values; a null starts a new segment. */
function linePath(points: readonly ChartPoint[], pick: (p: ChartPoint) => number | null, x: (at: number) => number, y: (v: number) => number) {
  let d = ''
  let open = false
  for (const p of points) {
    const v = pick(p)
    if (v === null) {
      open = false
      continue
    }
    d += `${open ? 'L' : 'M'}${x(p.at).toFixed(1)},${y(v).toFixed(1)}`
    open = true
  }
  return d
}

/** Closed area between the two series where both are known (the spread band). */
function bandPath(points: readonly ChartPoint[], x: (at: number) => number, y: (v: number) => number) {
  const both = points.filter((p) => p.primary !== null && p.secondary !== null)
  if (both.length < 2) return ''
  const top = both.map((p, i) => `${i ? 'L' : 'M'}${x(p.at).toFixed(1)},${y(p.secondary!).toFixed(1)}`).join('')
  const bottom = [...both]
    .reverse()
    .map((p) => `L${x(p.at).toFixed(1)},${y(p.primary!).toFixed(1)}`)
    .join('')
  return `${top}${bottom}Z`
}

/**
 * A responsive time-series line chart for the Gold screen: the leading series
 * as a 2px ink line, the comparison series muted (dashed as a reference or with
 * a shaded band), round-value gridlines, a crosshair that snaps to the nearest
 * snapshot under the pointer or arrow keys, and a screen-reader data table.
 * `masked` hides every figure (privacy mode) while keeping the line's shape.
 */
export function GoldHistoryChart({
  points,
  labels,
  ariaLabel,
  masked,
  readout,
  className,
}: {
  points: readonly ChartPoint[]
  labels: ChartSeriesLabels
  ariaLabel: string
  masked: boolean
  /** Renders the figures for the active point (the last one when nothing is under the pointer). */
  readout: (point: ChartPoint) => ReactNode
  className?: string
}) {
  const { m, intlLocale } = useI18n()
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(DEFAULT_WIDTH)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const [focused, setFocused] = useState(false)

  useLayoutEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(MIN_WIDTH, Math.round(entry.contentRect.width))))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const plotH = width >= 640 ? 260 : 200
  const plotW = width - Y_GUTTER
  const last = points.length - 1
  const active = points[activeIndex ?? last]

  const geometry = useMemo(() => {
    const values = points.flatMap((p) => [p.primary, p.secondary]).filter((v): v is number => v !== null)
    if (values.length === 0) return null
    let lo = Math.min(...values)
    let hi = Math.max(...values)
    const pad = Math.max((hi - lo) * 0.12, hi * 0.004, 100)
    lo -= pad
    hi += pad
    const ticks = niceTicks(lo, hi).filter((t) => t >= lo && t <= hi)
    const t0 = points[0].at
    const t1 = points[last].at
    const x = (at: number) => (t1 === t0 ? plotW / 2 : ((at - t0) / (t1 - t0)) * plotW)
    const y = (v: number) => TOP_PAD + (1 - (v - lo) / (hi - lo)) * plotH
    return { ticks, x, y, t0, t1 }
  }, [points, last, plotW, plotH])

  const dateTick = useMemo(() => {
    if (!geometry) return null
    const spanDays = (geometry.t1 - geometry.t0) / 86_400_000
    return new Intl.DateTimeFormat(intlLocale, spanDays > 330 ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' })
  }, [geometry, intlLocale])

  if (!geometry || !active || !dateTick) return null
  const { ticks, x, y } = geometry
  // Evenly spaced in time, not by index: recent days hold three snapshots each.
  const tickCount = geometry.t1 === geometry.t0 ? 1 : plotW >= 560 ? 5 : 3
  const xTicks = Array.from({ length: tickCount }, (_, i) =>
    tickCount === 1 ? geometry.t0 : geometry.t0 + ((geometry.t1 - geometry.t0) * i) / (tickCount - 1),
  )
  const money = (v: number | null) => (v === null ? '—' : masked ? PRIVACY_MASK : formatAmount(v, 'IDR', intlLocale))

  function indexAt(clientX: number, rect: DOMRect) {
    const px = ((clientX - rect.left) / rect.width) * width
    let best = 0
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(x(points[i].at) - px) < Math.abs(x(points[best].at) - px)) best = i
    }
    return best
  }

  function onPointer(event: PointerEvent<SVGSVGElement>) {
    setActiveIndex(indexAt(event.clientX, event.currentTarget.getBoundingClientRect()))
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const current = activeIndex ?? last
    const next =
      event.key === 'ArrowLeft'
        ? Math.max(0, current - 1)
        : event.key === 'ArrowRight'
          ? Math.min(last, current + 1)
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null
    if (next === null) return
    event.preventDefault()
    setActiveIndex(next)
  }

  const ax = x(active.at)
  const showCrosshair = activeIndex !== null

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {/* Announced only while the plot has keyboard focus, so pointer scrubbing stays quiet. */}
      <div className="flex flex-col gap-1.5" aria-live={focused ? 'polite' : 'off'} aria-atomic="true">
        {readout(active)}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="font-medium text-foreground tabular-nums">
            {formatGoldDateTime(new Date(active.at).toISOString(), intlLocale)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i aria-hidden="true" className="h-0.5 w-3.5 rounded-full bg-foreground" />
            {labels.primary}
            <AmountText
              amount={active.primary ?? 0}
              currency="IDR"
              allowPrivacy={masked}
              className={cn('font-medium text-foreground', active.primary === null && 'invisible')}
            />
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i
              aria-hidden="true"
              className={cn(
                'w-3.5 rounded-full',
                labels.secondaryStyle === 'reference'
                  ? 'h-0 border-t-[1.5px] border-dashed border-muted-foreground'
                  : 'h-[1.5px] bg-muted-foreground',
              )}
            />
            {labels.secondary}
            <AmountText
              amount={active.secondary ?? 0}
              currency="IDR"
              allowPrivacy={masked}
              className={cn('font-medium text-foreground', active.secondary === null && 'invisible')}
            />
          </span>
        </div>
      </div>

      <div
        ref={box}
        tabIndex={0}
        role="group"
        aria-label={`${ariaLabel}. ${m.gold.chartKeysHint}`}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false)
          setActiveIndex(null)
        }}
        className="relative rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <svg
          role="img"
          aria-label={ariaLabel}
          viewBox={`0 0 ${width} ${TOP_PAD + plotH + AXIS_BAND}`}
          className="block h-auto w-full touch-pan-y overflow-visible select-none"
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse') setActiveIndex(null)
          }}
        >
          <g aria-hidden="true">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={0} x2={plotW} y1={Math.round(y(t)) + 0.5} y2={Math.round(y(t)) + 0.5} stroke="var(--border)" strokeWidth={1} />
                {!masked && (
                  <text x={width} y={y(t) + 4} textAnchor="end" className="fill-muted-foreground text-xs tabular-nums">
                    {compact(t, intlLocale)}
                  </text>
                )}
              </g>
            ))}

            {labels.secondaryStyle === 'band' && <path d={bandPath(points, x, y)} fill="var(--foreground)" fillOpacity={0.05} />}

            <path
              d={linePath(points, (p) => p.secondary, x, y)}
              fill="none"
              stroke="var(--muted-foreground)"
              strokeWidth={1.5}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={labels.secondaryStyle === 'reference' ? '6 4' : undefined}
            />
            <path
              d={linePath(points, (p) => p.primary, x, y)}
              fill="none"
              stroke="var(--foreground)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {showCrosshair && (
              <line x1={ax} x2={ax} y1={TOP_PAD} y2={TOP_PAD + plotH} stroke="var(--muted-foreground)" strokeWidth={1} />
            )}
            {active.secondary !== null && showCrosshair && (
              <circle cx={ax} cy={y(active.secondary)} r={4} fill="var(--muted-foreground)" stroke="var(--card)" strokeWidth={2} />
            )}
            {active.primary !== null && (
              <circle cx={ax} cy={y(active.primary)} r={4.5} fill="var(--foreground)" stroke="var(--card)" strokeWidth={2} />
            )}

            {xTicks.map((at, n) => (
              <text
                key={at}
                x={x(at)}
                y={TOP_PAD + plotH + 18}
                textAnchor={tickCount === 1 ? 'middle' : n === 0 ? 'start' : n === tickCount - 1 ? 'end' : 'middle'}
                className="fill-muted-foreground text-xs tabular-nums"
              >
                {dateTick.format(at)}
              </text>
            ))}
          </g>
          {/* The whole plot is the hit target: the crosshair finds the nearest snapshot. */}
          <rect x={0} y={0} width={plotW} height={TOP_PAD + plotH} fill="transparent" />
        </svg>
      </div>

      {/* sr-only on the wrapper: a table ignores the 1px box and would stretch the page. */}
      <div className="sr-only">
        <table>
          <caption>{m.gold.chartData}</caption>
          <thead>
            <tr>
              <th scope="col">{m.gold.date}</th>
              <th scope="col">{labels.primary}</th>
              <th scope="col">{labels.secondary}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.at}>
                <th scope="row">{formatGoldDateTime(new Date(p.at).toISOString(), intlLocale)}</th>
                <td>{money(p.primary)}</td>
                <td>{money(p.secondary)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
