import type { CashflowPart, MonthlyCashflow } from '#/lib/ledger/summary'

export const CASHFLOW_VIEWS = ['cashflow', 'expense', 'income'] as const
/** Income against expense, or one of them split by tag. */
export type CashflowView = (typeof CASHFLOW_VIEWS)[number]

/** How many tag parts get a slice of their own before the rest share one. */
export const MAX_PARTS = 4

export type CashflowSlice =
  | { key: 'income' | 'expense'; kind: 'income' | 'expense'; total: number }
  | { key: string; kind: 'tags'; tags: string[]; total: number }
  | { key: 'rest'; kind: 'rest'; count: number; total: number }

function partSlices(parts: readonly CashflowPart[]): CashflowSlice[] {
  // A rest of one would say less than the part itself, in the same space.
  const shown = parts.length === MAX_PARTS + 1 ? parts : parts.slice(0, MAX_PARTS)
  const rest = parts.slice(shown.length)
  const slices: CashflowSlice[] = shown.map(({ tags, total }) => ({
    key: `tags:${tags.join(' ')}`,
    kind: 'tags',
    tags,
    total,
  }))
  if (rest.length > 0) {
    slices.push({
      key: 'rest',
      kind: 'rest',
      count: rest.length,
      total: rest.reduce((sum, part) => sum + part.total, 0),
    })
  }
  return slices
}

/** The ring's slices for a view; their totals add up to the whole ring. Empty when there is nothing to draw. */
export function cashflowSlices(month: MonthlyCashflow, view: CashflowView): CashflowSlice[] {
  if (view === 'income') return partSlices(month.incomeParts)
  if (view === 'expense') return partSlices(month.expenseParts)
  return (['income', 'expense'] as const)
    .map((kind) => ({ key: kind, kind, total: month[kind] }))
    .filter((slice) => slice.total > 0)
}

/** Percent of the ink in each part's colour, largest part strongest. Checked against every palette in the tests. */
export const RAMP = [100, 83, 68, 56, 44]
/** Percent of the muted ink in the colour of the rest. */
export const REST = 50

export function sliceColor(slice: CashflowSlice, index: number, view: CashflowView): string {
  if (slice.kind === 'income' || slice.kind === 'expense') return `var(--${slice.kind})`
  if (slice.kind === 'rest') return `color-mix(in oklab, var(--muted-foreground) ${REST}%, var(--card))`
  return `color-mix(in oklab, var(--${view === 'income' ? 'income' : 'expense'}) ${RAMP[index]}%, var(--card))`
}

const percentFormatters = new Map<string, Intl.NumberFormat>()

/** A whole percentage; a sliver reads "<1%" rather than "0%". */
export function formatShare(share: number, intlLocale: string): string {
  let formatter = percentFormatters.get(intlLocale)
  if (!formatter) {
    formatter = new Intl.NumberFormat(intlLocale, { style: 'percent', maximumFractionDigits: 0 })
    percentFormatters.set(intlLocale, formatter)
  }
  return share > 0 && share < 0.005 ? `<${formatter.format(0.01)}` : formatter.format(share)
}
