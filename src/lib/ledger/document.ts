import { compareStrings } from './compare'
import type { Entry, LedgerDocument, LedgerSnapshot, Wallet } from './types'

export const EMPTY_SNAPSHOT: LedgerSnapshot = { wallets: [], entries: [] }

/**
 * Rebuilds each record with a fixed key order and only its known fields, so
 * extra local fields (such as `dirty`) never reach the JSON and key order
 * never depends on how the record was assembled.
 */
export function canonicalWallet(w: Wallet): Wallet {
  return {
    id: w.id,
    name: w.name,
    currency: w.currency,
    archived: w.archived,
    deleted: w.deleted,
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
  }
}

export function canonicalEntry(e: Entry): Entry {
  return {
    id: e.id,
    walletId: e.walletId,
    kind: e.kind,
    amount: e.amount,
    description: e.description,
    tags: [...e.tags],
    occurredAt: e.occurredAt,
    transferId: e.transferId,
    deleted: e.deleted,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  }
}

/**
 * The Drive copy / JSON backup for a snapshot. Wallets and entries are sorted
 * by id, so the same data always produces the same JSON.
 */
export function toLedgerDocument(snapshot: LedgerSnapshot, savedAt: string): LedgerDocument {
  return {
    format: 'treasury-ledger',
    schemaVersion: 1,
    savedAt,
    wallets: snapshot.wallets.map(canonicalWallet).sort((a, b) => compareStrings(a.id, b.id)),
    entries: snapshot.entries.map(canonicalEntry).sort((a, b) => compareStrings(a.id, b.id)),
  }
}
