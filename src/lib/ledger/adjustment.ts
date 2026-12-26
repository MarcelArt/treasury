import type { Entry, EntryKind } from './types'

/**
 * A balance adjustment: the person types what a wallet actually holds and the
 * ledger records the gap as one ordinary entry, so it syncs, backs up and
 * edits like any other.
 */

/**
 * One wallet's balance from its non-deleted entries that occurred at or
 * before `at`, in hundredths. Both are `toISOString()` strings, which sort in
 * time order.
 */
export function walletBalanceAt(entries: readonly Entry[], walletId: string, at: string): number {
  let balance = 0
  for (const entry of entries) {
    if (entry.deleted || entry.walletId !== walletId || entry.occurredAt > at) continue
    balance += entry.kind === 'income' ? entry.amount : -entry.amount
  }
  return balance
}

/**
 * The entry that takes a wallet from `recorded` to `actual`: an income (a
 * debit) when the wallet holds more than recorded, an expense (a credit) when
 * it holds less, and null when they already match.
 */
export function balanceAdjustment(recorded: number, actual: number): { kind: EntryKind; amount: number } | null {
  const difference = actual - recorded
  if (difference === 0) return null
  return { kind: difference > 0 ? 'income' : 'expense', amount: Math.abs(difference) }
}
