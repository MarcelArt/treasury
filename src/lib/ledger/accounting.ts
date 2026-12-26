import { z } from 'zod'
import { compareStrings } from './compare'
import { dayKeyInZone, deviceTimeZone, foldSearchText } from './text-time'
import type { Entry } from './types'

export const walletLedgerSearchSchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  type: z.enum(['income', 'expense', 'transfer']).optional().catch(undefined),
  tags: z.array(z.string()).optional().catch(undefined),
  q: z.string().optional().catch(undefined),
  sort: z.enum(['desc', 'asc']).optional().catch(undefined),
  add: z.enum(['expense', 'income', 'transfer', 'adjustment']).optional().catch(undefined),
  entry: z.string().optional().catch(undefined),
})

export type WalletLedgerSearch = z.infer<typeof walletLedgerSearchSchema>

export type WalletLedgerFilters = Omit<WalletLedgerSearch, 'add' | 'entry'>

export interface WalletLedgerRow {
  entry: Entry
  /** Positive hundredths when entry.kind === 'income' (incl. incoming transfer half), else 0. */
  debit: number
  /** Positive hundredths when entry.kind === 'expense' (incl. outgoing transfer half), else 0. */
  credit: number
  /** True historical wallet balance after this entry; null when subset filters hide intermediate rows. */
  balance: number | null
}

export interface WalletLedgerResult {
  rows: WalletLedgerRow[]
  totalDebit: number
  totalCredit: number
  /** totalDebit - totalCredit over matched rows. */
  net: number
  /** True balance at end of filtered date window, or `net` when `hasSubsetFilter` is true. */
  closingBalance: number
  /** Current total balance of the wallet across all non-deleted entries (unfiltered). */
  walletBalance: number
  /** Cumulative balance of entries strictly before `filters.from` (0 when none). */
  broughtForward: number
  /** True only when `filters.from` is set, at least one non-deleted entry occurred before `from`, and `!hasSubsetFilter`. */
  showBroughtForward: boolean
  /** True when `type`, non-empty `tags`, or non-empty `q` is active. */
  hasSubsetFilter: boolean
}

/** Strips empty strings, empty `tags: []`, and default `sort: 'desc'` so URLs remain minimal. */
export function cleanWalletLedgerSearch(search: WalletLedgerSearch): WalletLedgerSearch {
  const next: WalletLedgerSearch = {}
  if (search.from) next.from = search.from
  if (search.to) next.to = search.to
  if (search.type) next.type = search.type
  if (search.tags && search.tags.length > 0) next.tags = search.tags
  if (search.q && search.q.trim() !== '') next.q = search.q
  if (search.sort === 'asc') next.sort = 'asc'
  if (search.add) next.add = search.add
  if (search.entry) next.entry = search.entry
  return next
}

/**
 * Pure: computes a single wallet's accounting-book ledger from zero.
 * Entries are ordered deterministically by `(occurredAt, createdAt, id)` so running balances
 * stay identical whether viewed newest-first (`desc`, default) or oldest-first (`asc`).
 */
export function computeWalletLedger(
  entries: readonly Entry[],
  walletId: string,
  filters: WalletLedgerFilters = {},
  timeZone?: string,
): WalletLedgerResult {
  const chronological = entries
    .filter((entry) => entry.walletId === walletId && !entry.deleted)
    .sort(
      (a, b) =>
        compareStrings(a.occurredAt, b.occurredAt) ||
        compareStrings(a.createdAt, b.createdAt) ||
        compareStrings(a.id, b.id),
    )

  const zone = filters.from || filters.to ? (timeZone ?? deviceTimeZone()) : undefined
  let running = 0
  let broughtForward = 0
  let hasPriorEntries = false
  const inDateWindow: Array<{ entry: Entry; debit: number; credit: number; trueBalance: number }> = []

  for (const entry of chronological) {
    const debit = entry.kind === 'income' ? entry.amount : 0
    const credit = entry.kind === 'expense' ? entry.amount : 0
    running += debit - credit

    if (zone !== undefined) {
      const day = dayKeyInZone(entry.occurredAt, zone)
      if (filters.from && day < filters.from) {
        broughtForward = running
        hasPriorEntries = true
        continue
      }
      if (filters.to && day > filters.to) {
        continue
      }
    }

    inDateWindow.push({ entry, debit, credit, trueBalance: running })
  }

  const walletBalance = running
  const requiredTags = filters.tags && filters.tags.length > 0 ? filters.tags : null
  const needle = filters.q ? foldSearchText(filters.q.trim()) : ''
  const hasSubsetFilter = Boolean(filters.type || requiredTags || needle !== '')

  const matched = hasSubsetFilter
    ? inDateWindow.filter(({ entry }) => {
        if (filters.type === 'transfer') {
          if (entry.transferId === null) return false
        } else if (filters.type === 'income' || filters.type === 'expense') {
          if (entry.kind !== filters.type || entry.transferId !== null) return false
        }

        if (requiredTags && !requiredTags.every((tag) => entry.tags.includes(tag))) {
          return false
        }

        if (needle !== '') {
          const inDesc = foldSearchText(entry.description).includes(needle)
          const inTags = !inDesc && entry.tags.some((tag) => foldSearchText(tag).includes(needle))
          if (!inDesc && !inTags) return false
        }

        return true
      })
    : inDateWindow

  let totalDebit = 0
  let totalCredit = 0
  for (const item of matched) {
    totalDebit += item.debit
    totalCredit += item.credit
  }

  const net = totalDebit - totalCredit
  const closingBalance = hasSubsetFilter
    ? net
    : inDateWindow.length > 0
      ? inDateWindow[inDateWindow.length - 1].trueBalance
      : broughtForward

  const rows: WalletLedgerRow[] = matched.map((item) => ({
    entry: item.entry,
    debit: item.debit,
    credit: item.credit,
    balance: hasSubsetFilter ? null : item.trueBalance,
  }))

  if ((filters.sort ?? 'desc') === 'desc') {
    rows.reverse()
  }

  return {
    rows,
    totalDebit,
    totalCredit,
    net,
    closingBalance,
    walletBalance,
    broughtForward,
    showBroughtForward: Boolean(filters.from && hasPriorEntries && !hasSubsetFilter),
    hasSubsetFilter,
  }
}
