import { compareStrings } from './compare'
import type { Entry, Wallet } from './types'

/**
 * Monthly figures for the Summary screen. Months are calendar months in the
 * device's time zone unless a `timeZone` is given.
 */
export interface SummaryScope {
  /** "YYYY-MM" */
  month: string
  /** Set → that wallet only, transfer entries included. Unset → all wallets, transfers excluded. */
  walletId?: string
  /** IANA zone, e.g. "Asia/Jakarta". Defaults to the device's zone. */
  timeZone?: string
}

export interface MonthlyTotals {
  currency: string
  income: number
  expense: number
  net: number
}

export interface TagTotal {
  currency: string
  /** "" for untagged expenses, shown as "Untagged". */
  tag: string
  total: number
}

const monthFormatters = new Map<string, Intl.DateTimeFormat>()

function deviceTimeZone(): string {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone
}

/** "2026-01-31T17:30:00Z" with "Asia/Jakarta" → "2026-02". */
export function monthKey(iso: string, timeZone?: string): string {
  const zone = timeZone ?? deviceTimeZone()
  let formatter = monthFormatters.get(zone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit' })
    monthFormatters.set(zone, formatter)
  }
  const parts = formatter.formatToParts(new Date(iso))
  const year = parts.find((p) => p.type === 'year')?.value ?? ''
  const month = parts.find((p) => p.type === 'month')?.value ?? ''
  return `${year.padStart(4, '0')}-${month}`
}

/**
 * The non-deleted entries in the scope's month and wallet, paired with their
 * wallet's currency. Entries whose wallet is unknown are skipped, because
 * their currency is unknown.
 */
function* scopedEntries(
  entries: readonly Entry[],
  wallets: readonly Wallet[],
  scope: SummaryScope,
  includeTransfers: boolean,
): Generator<[Entry, string]> {
  const currencyOf = new Map(wallets.map((w) => [w.id, w.currency]))
  const zone = scope.timeZone ?? deviceTimeZone()
  for (const entry of entries) {
    if (entry.deleted) continue
    if (scope.walletId && entry.walletId !== scope.walletId) continue
    if (!includeTransfers && entry.transferId !== null) continue
    const currency = currencyOf.get(entry.walletId)
    if (currency === undefined) continue
    if (monthKey(entry.occurredAt, zone) !== scope.month) continue
    yield [entry, currency]
  }
}

/**
 * Income, expense and net per currency for the month, sorted by currency.
 * Only currencies with at least one entry appear.
 *  - walletId set → that wallet only, transfer entries INCLUDED.
 *  - walletId unset → all wallets, entries with a transferId EXCLUDED (ADR-0004).
 */
export function monthlySummary(
  entries: readonly Entry[],
  wallets: readonly Wallet[],
  scope: SummaryScope,
): MonthlyTotals[] {
  const rows = new Map<string, MonthlyTotals>()
  for (const [entry, currency] of scopedEntries(entries, wallets, scope, Boolean(scope.walletId))) {
    let row = rows.get(currency)
    if (!row) {
      row = { currency, income: 0, expense: 0, net: 0 }
      rows.set(currency, row)
    }
    if (entry.kind === 'income') row.income += entry.amount
    else row.expense += entry.amount
  }
  return [...rows.values()]
    .map((row) => ({ ...row, net: row.income - row.expense }))
    .sort((a, b) => compareStrings(a.currency, b.currency))
}

/**
 * Expense totals per (currency, tag) for the month. Transfer entries are
 * always excluded. An entry with two tags counts toward both, so rows can add
 * up to more than the month's expense; untagged entries go under tag "".
 * Sorted by currency, then largest total first, then by tag.
 */
export function tagBreakdown(entries: readonly Entry[], wallets: readonly Wallet[], scope: SummaryScope): TagTotal[] {
  const rows = new Map<string, TagTotal>()
  for (const [entry, currency] of scopedEntries(entries, wallets, scope, false)) {
    if (entry.kind !== 'expense') continue
    for (const tag of entry.tags.length > 0 ? entry.tags : ['']) {
      const key = `${currency}\u0000${tag}`
      const row = rows.get(key)
      if (row) row.total += entry.amount
      else rows.set(key, { currency, tag, total: entry.amount })
    }
  }
  return [...rows.values()].sort(
    (a, b) => compareStrings(a.currency, b.currency) || b.total - a.total || compareStrings(a.tag, b.tag),
  )
}

export interface CashflowPart {
  /** The entries' exact tag set, sorted; empty for untagged entries. */
  tags: string[]
  total: number
}

export interface MonthlyCashflow extends MonthlyTotals {
  /** Largest first; the totals add up to `income`. */
  incomeParts: CashflowPart[]
  /** Largest first; the totals add up to `expense`. */
  expenseParts: CashflowPart[]
}

/**
 * The month's income and expense per currency, each split into parts that add
 * up exactly. Unlike `tagBreakdown`, an entry with several tags counts once,
 * under that combination of tags, so the parts can be drawn as shares of a
 * whole. Same scope rules as `monthlySummary`; sorted by currency.
 */
export function monthlyCashflow(
  entries: readonly Entry[],
  wallets: readonly Wallet[],
  scope: SummaryScope,
): MonthlyCashflow[] {
  const parts = new Map<string, Map<string, CashflowPart>>()
  for (const [entry, currency] of scopedEntries(entries, wallets, scope, Boolean(scope.walletId))) {
    const group = `${currency}|${entry.kind}`
    let byTags = parts.get(group)
    if (!byTags) parts.set(group, (byTags = new Map()))
    const tags = [...entry.tags].sort(compareStrings)
    const key = tags.join('\u0000')
    const part = byTags.get(key)
    if (part) part.total += entry.amount
    else byTags.set(key, { tags, total: entry.amount })
  }
  const ranked = (currency: string, kind: Entry['kind']) =>
    [...(parts.get(`${currency}|${kind}`)?.values() ?? [])].sort(
      (a, b) => b.total - a.total || compareStrings(a.tags.join(' '), b.tags.join(' ')),
    )
  return monthlySummary(entries, wallets, scope).map((row) => ({
    ...row,
    incomeParts: ranked(row.currency, 'income'),
    expenseParts: ranked(row.currency, 'expense'),
  }))
}

/** The last `count` month keys ending at `endMonth`, oldest first: ('2026-02', 3) → ['2025-12','2026-01','2026-02']. */
export function monthSeries(endMonth: string, count: number): string[] {
  const match = /^(\d{4})-(\d{2})$/.exec(endMonth)
  const month = match ? Number(match[2]) : 0
  if (!match || month < 1 || month > 12) throw new RangeError(`Invalid month key: ${endMonth}`)
  const end = Number(match[1]) * 12 + month - 1
  const length = Math.max(0, Math.floor(count))
  return Array.from({ length }, (_, i) => {
    const index = end - (length - 1 - i)
    const year = Math.floor(index / 12)
    return `${String(year).padStart(4, '0')}-${String((index % 12) + 1).padStart(2, '0')}`
  })
}
