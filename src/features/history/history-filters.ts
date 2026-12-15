import { z } from 'zod'
import { compareStrings } from '#/lib/ledger/compare'
import type { Entry } from '#/lib/ledger/types'

export const historySearchSchema = z.object({
  wallet: z.string().optional().catch(undefined),
  type: z.enum(['income', 'expense', 'transfer']).optional().catch(undefined),
  tags: z.array(z.string()).optional().catch(undefined),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  q: z.string().optional().catch(undefined),
  entry: z.string().optional().catch(undefined),
})

export type HistoryFilters = z.infer<typeof historySearchSchema>

export type HistoryTypeFilter = NonNullable<HistoryFilters['type']>

export type DatePresetKey = 'thisMonth' | 'lastMonth' | 'last30Days'

const dayFormatters = new Map<string, Intl.DateTimeFormat>()

function deviceTimeZone(): string {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone
}

/** Calendar day ("YYYY-MM-DD") of an ISO timestamp in `timeZone` (default: device zone). */
export function dayKeyInZone(iso: string, timeZone?: string): string {
  const zone = timeZone ?? deviceTimeZone()
  let formatter = dayFormatters.get(zone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
    dayFormatters.set(zone, formatter)
  }
  const parts = formatter.formatToParts(new Date(iso))
  const year = parts.find((p) => p.type === 'year')?.value ?? ''
  const month = parts.find((p) => p.type === 'month')?.value ?? ''
  const day = parts.find((p) => p.type === 'day')?.value ?? ''
  return `${year.padStart(4, '0')}-${month}-${day}`
}

/** Case- and accent-insensitive search folding (NFD + strip diacritics). */
export function foldSearchText(text: string): string {
  return text.normalize('NFD').replace(/[\p{Diacritic}\p{M}]/gu, '').toLowerCase()
}

/**
 * Pure: returns non-deleted entries matching every set filter, newest `occurredAt` first.
 * `type` 'income' / 'expense' exclude transfer halves; `type` 'transfer' matches only entries with `transferId`.
 * `q` matches description or any tag, case- and accent-insensitive.
 */
export function filterEntries(entries: readonly Entry[], filters: HistoryFilters, timeZone?: string): Entry[] {
  const zone = filters.from || filters.to ? (timeZone ?? deviceTimeZone()) : undefined
  const needle = filters.q ? foldSearchText(filters.q.trim()) : ''
  const requiredTags = filters.tags && filters.tags.length > 0 ? filters.tags : null

  const matched: Entry[] = []
  for (const entry of entries) {
    if (entry.deleted) continue
    if (filters.wallet && entry.walletId !== filters.wallet) continue

    if (filters.type === 'transfer') {
      if (entry.transferId === null) continue
    } else if (filters.type === 'income' || filters.type === 'expense') {
      if (entry.kind !== filters.type || entry.transferId !== null) continue
    }

    if (requiredTags && !requiredTags.every((tag) => entry.tags.includes(tag))) continue

    if (zone !== undefined) {
      const day = dayKeyInZone(entry.occurredAt, zone)
      if (filters.from && day < filters.from) continue
      if (filters.to && day > filters.to) continue
    }

    if (needle !== '') {
      const inDesc = foldSearchText(entry.description).includes(needle)
      const inTags = !inDesc && entry.tags.some((tag) => foldSearchText(tag).includes(needle))
      if (!inDesc && !inTags) continue
    }

    matched.push(entry)
  }

  return matched.sort((a, b) => compareStrings(b.occurredAt, a.occurredAt))
}

/** Drops unset or empty filter fields so URLs stay minimal. */
export function cleanFilters(filters: HistoryFilters): HistoryFilters {
  const next: HistoryFilters = {}
  if (filters.wallet) next.wallet = filters.wallet
  if (filters.type) next.type = filters.type
  if (filters.tags && filters.tags.length > 0) next.tags = filters.tags
  if (filters.from) next.from = filters.from
  if (filters.to) next.to = filters.to
  if (filters.q && filters.q.trim() !== '') next.q = filters.q
  if (filters.entry) next.entry = filters.entry
  return next
}

/** Number of active filter chips (wallet, type, each tag, and date range). */
export function countSheetFilters(filters: HistoryFilters): number {
  let count = 0
  if (filters.wallet) count += 1
  if (filters.type) count += 1
  if (filters.tags) count += filters.tags.length
  if (filters.from || filters.to) count += 1
  return count
}

/** True when any filter (sheet filters or text query) narrows the list. */
export function hasActiveFilters(filters: HistoryFilters): boolean {
  return countSheetFilters(filters) > 0 || Boolean(filters.q && filters.q.trim() !== '')
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0')

function formatLocalYmd(d: Date): string {
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function makeLocalNoon(year: number, monthIndex: number, day: number): Date {
  const d = new Date(2000, 0, 1, 12, 0, 0)
  d.setFullYear(year, monthIndex, day)
  return d
}

/** Inclusive local date ranges ("YYYY-MM-DD") for the three filter shortcuts relative to `today`. */
export function dateRangePresets(today: string): Record<DatePresetKey, { from: string; to: string }> {
  const [y, m, d] = today.split('-').map(Number)
  return {
    thisMonth: {
      from: formatLocalYmd(makeLocalNoon(y, m - 1, 1)),
      to: formatLocalYmd(makeLocalNoon(y, m, 0)),
    },
    lastMonth: {
      from: formatLocalYmd(makeLocalNoon(y, m - 2, 1)),
      to: formatLocalYmd(makeLocalNoon(y, m - 1, 0)),
    },
    last30Days: {
      from: formatLocalYmd(makeLocalNoon(y, m - 1, d - 29)),
      to: formatLocalYmd(makeLocalNoon(y, m - 1, d)),
    },
  }
}

export function matchingDatePreset(
  from: string | undefined,
  to: string | undefined,
  presets: Record<DatePresetKey, { from: string; to: string }>,
): DatePresetKey | null {
  if (!from || !to) return null
  for (const key of ['thisMonth', 'lastMonth', 'last30Days'] as const) {
    if (presets[key].from === from && presets[key].to === to) return key
  }
  return null
}
