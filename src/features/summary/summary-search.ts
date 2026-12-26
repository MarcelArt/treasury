import { z } from 'zod'

export const summarySearchSchema = z.object({
  /** "YYYY-MM"; unset → the current local month. */
  month: z.string().regex(/^\d{4}-\d{2}$/).optional().catch(undefined),
  /** Unset → all wallets, transfers excluded. Set → that wallet, transfers included. */
  wallet: z.string().optional().catch(undefined),
  /** The chart's series; unset or not in the scope → the first currency with activity. */
  currency: z.string().regex(/^[A-Z]{3}$/).optional().catch(undefined),
  /** True → archived wallets count and can be picked. Unset → they are left out. */
  archived: z.boolean().optional().catch(undefined),
})

export type SummarySearch = z.infer<typeof summarySearchSchema>

/** Drops unset fields so URLs stay minimal. */
export function cleanSummarySearch(search: SummarySearch): SummarySearch {
  const next: SummarySearch = {}
  if (search.month) next.month = search.month
  if (search.wallet) next.wallet = search.wallet
  if (search.currency) next.currency = search.currency
  if (search.archived) next.archived = true
  return next
}

function parseMonth(month: string): { year: number; month: number } {
  const [year, m] = month.split('-').map(Number)
  return { year, month: m }
}

/** ('2026-12', -1) → '2026-11'; ('2026-12', 1) → '2027-01'. */
export function shiftMonth(month: string, delta: number): string {
  const p = parseMonth(month)
  const index = p.year * 12 + (p.month - 1) + delta
  return `${String(Math.floor(index / 12)).padStart(4, '0')}-${String((index % 12) + 1).padStart(2, '0')}`
}

/** The month's first and last calendar day: '2026-02' → { from: '2026-02-01', to: '2026-02-28' }. */
export function monthDayRange(month: string): { from: string; to: string } {
  const p = parseMonth(month)
  const lastDay = new Date(Date.UTC(p.year, p.month, 0)).getUTCDate()
  return { from: `${month}-01`, to: `${month}-${String(lastDay).padStart(2, '0')}` }
}

const monthNameFormatters = new Map<string, Intl.DateTimeFormat>()

/** '2026-12' → "December 2026" (en-US, `long`) / "Des" (id-ID, `short`). */
export function formatMonth(month: string, intlLocale: string, style: 'long' | 'short' = 'long'): string {
  const key = `${intlLocale}|${style}`
  let formatter = monthNameFormatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(
      intlLocale,
      style === 'long' ? { month: 'long', year: 'numeric', timeZone: 'UTC' } : { month: 'short', timeZone: 'UTC' },
    )
    monthNameFormatters.set(key, formatter)
  }
  const p = parseMonth(month)
  return formatter.format(new Date(Date.UTC(p.year, p.month - 1, 1)))
}
