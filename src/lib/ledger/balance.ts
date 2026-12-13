import { compareStrings } from './compare'
import type { Entry, Wallet } from './types'

/**
 * walletId → incomes − expenses, in hundredths. Wallets have no opening
 * balance and may go negative. Deleted entries never count; transfer halves
 * count like any other entry (ADR-0004).
 */
export function walletBalances(entries: readonly Entry[]): Map<string, number> {
  const balances = new Map<string, number>()
  for (const entry of entries) {
    if (entry.deleted) continue
    const delta = entry.kind === 'income' ? entry.amount : -entry.amount
    balances.set(entry.walletId, (balances.get(entry.walletId) ?? 0) + delta)
  }
  return balances
}

/**
 * One total per currency over active (not archived, not deleted) wallets,
 * sorted by currency code. A wallet missing from `balances` counts as zero.
 */
export function totalsByCurrency(
  wallets: readonly Wallet[],
  balances: ReadonlyMap<string, number>,
): Array<{ currency: string; total: number }> {
  const totals = new Map<string, number>()
  for (const wallet of wallets) {
    if (wallet.archived || wallet.deleted) continue
    totals.set(wallet.currency, (totals.get(wallet.currency) ?? 0) + (balances.get(wallet.id) ?? 0))
  }
  return [...totals]
    .map(([currency, total]) => ({ currency, total }))
    .sort((a, b) => compareStrings(a.currency, b.currency))
}
