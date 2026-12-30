import type { ReactNode } from 'react'

const SIZE = 200
const STROKE = 22
const RADIUS = (SIZE - STROKE) / 2
const LENGTH = 2 * Math.PI * RADIUS
const GAP = 2.5
/** Always this many arcs, so switching views redraws the ring instead of replacing it. */
const ARCS = 5

export interface RingSlice {
  key: string
  /** 0 to 1; the slices add up to 1. */
  share: number
  color: string
}

/**
 * The cashflow ring. It is a picture of the list beside it, which carries every
 * figure and the keyboard controls, so assistive technology skips it. Hovering
 * or tapping an arc is a shortcut to the matching list row.
 */
export function CashflowRing({
  slices,
  activeKey,
  onHover,
  onSelect,
  children,
}: {
  slices: readonly RingSlice[]
  activeKey: string | null
  onHover: (key: string | null) => void
  onSelect: (key: string) => void
  /** The readout in the middle. */
  children: ReactNode
}) {
  let start = 0
  const gap = slices.length > 1 ? GAP : 0

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[232px]">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="size-full -rotate-90" aria-hidden="true">
        <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke="var(--muted)" strokeWidth={slices.length > 0 ? 0 : STROKE} />
        {Array.from({ length: ARCS }, (_, i) => {
          const slice = slices.at(i)
          const length = slice ? Math.max(slice.share * LENGTH - gap, 1) : 0
          const offset = start + gap / 2
          start += slice ? slice.share * LENGTH : 0
          return (
            <circle
              key={i}
              data-slice={slice?.key}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              strokeWidth={STROKE}
              strokeDasharray={`${length} ${LENGTH - length}`}
              strokeDashoffset={-offset}
              pointerEvents={slice ? 'stroke' : 'none'}
              style={{ stroke: slice?.color ?? 'transparent' }}
              className="cursor-pointer transition-[stroke-dasharray,stroke-dashoffset,stroke,opacity] duration-300 ease-out motion-reduce:transition-none"
              opacity={slice && activeKey !== null && activeKey !== slice.key ? 0.3 : 1}
              onPointerEnter={(event) => {
                if (slice && event.pointerType === 'mouse') onHover(slice.key)
              }}
              onPointerLeave={() => onHover(null)}
              onClick={() => {
                if (slice) onSelect(slice.key)
              }}
            />
          )
        })}
      </svg>
      <div className="pointer-events-none absolute inset-[13%] flex flex-col items-center justify-center gap-0.5 px-1 text-center">
        {children}
      </div>
    </div>
  )
}
