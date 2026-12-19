import type { Entry, LedgerSnapshot } from '#/lib/ledger/types'
import { backupIssue } from './errors'
import type { BackupIssue } from './errors'

export interface IntegrityOptions {
  /** The file row of each entry (CSV). Without it, issues name `entries[i]`. */
  entryRows?: readonly number[]
}

/**
 * The cross-record rules a file must meet before it is imported, whatever its
 * format: unique ids, every entry in a wallet of the file, and every transfer
 * made of one expense and one income with the same amount, in two different
 * wallets of one currency (ADR-0004). Returns one issue per problem; any
 * issue rejects the whole import.
 *
 * A transfer whose halves are both deleted is not checked: once it is gone, a
 * wallet may change currency, so its old halves can differ.
 */
export function validateLedgerIntegrity(snapshot: LedgerSnapshot, opts: IntegrityOptions = {}): BackupIssue[] {
  const issues: BackupIssue[] = []
  const atEntry = (i: number) => (opts.entryRows ? { row: opts.entryRows[i] } : { path: `entries[${i}]` })

  const wallets = new Map<string, { currency: string }>()
  snapshot.wallets.forEach((wallet, i) => {
    if (wallets.has(wallet.id)) issues.push(backupIssue('duplicateId', [wallet.id], { path: `wallets[${i}]` }))
    else wallets.set(wallet.id, wallet)
  })

  const entriesById = new Map<string, Entry>()
  const transfers = new Map<string, number[]>()
  snapshot.entries.forEach((entry, i) => {
    if (entriesById.has(entry.id)) issues.push(backupIssue('duplicateId', [entry.id], atEntry(i)))
    else entriesById.set(entry.id, entry)
    if (!wallets.has(entry.walletId)) issues.push(backupIssue('unknownWallet', [entry.walletId], atEntry(i)))
    if (entry.transferId !== null) {
      const halves = transfers.get(entry.transferId)
      if (halves) halves.push(i)
      else transfers.set(entry.transferId, [i])
    }
  })

  for (const [transferId, indexes] of transfers) {
    const halves = indexes.map((i) => snapshot.entries[i])
    if (halves.every((e) => e.deleted)) continue
    const where = atEntry(indexes[0])
    const expense = halves.find((e) => e.kind === 'expense')
    const income = halves.find((e) => e.kind === 'income')
    if (halves.length !== 2 || !expense || !income) {
      issues.push(backupIssue('transferHalves', [transferId], where))
      continue
    }
    if (expense.amount !== income.amount) issues.push(backupIssue('transferAmounts', [transferId], where))
    if (expense.walletId === income.walletId) {
      issues.push(backupIssue('transferWallets', [transferId], where))
      continue
    }
    const from = wallets.get(expense.walletId)
    const to = wallets.get(income.walletId)
    if (from && to && from.currency !== to.currency) issues.push(backupIssue('transferCurrency', [transferId], where))
  }

  const goldHoldingIds = new Set<string>()
  snapshot.goldHoldings.forEach((holding, i) => {
    const where = { path: `goldHoldings[${i}]` }
    if (goldHoldingIds.has(holding.id)) issues.push(backupIssue('duplicateId', [holding.id], where))
    goldHoldingIds.add(holding.id)

    if (!holding.deleted && holding.linkedEntryId !== null) {
      const entry = entriesById.get(holding.linkedEntryId)
      if (!entry || entry.deleted) {
        issues.push(backupIssue('unknownGoldLinkedEntry', [holding.linkedEntryId], where))
      } else {
        const wallet = wallets.get(entry.walletId)
        if (wallet && wallet.currency !== 'IDR') {
          issues.push(backupIssue('goldLinkedEntryCurrency', [holding.linkedEntryId], where))
        }
      }
    }
  })

  return issues
}
