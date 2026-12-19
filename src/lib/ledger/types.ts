import type { GoldHolding } from '#/lib/gold/types'

/**
 * Treasury's records as they are synced and backed up. Local-only fields such
 * as `dirty` are added by the on-device store (step 05). Times are ISO-8601
 * UTC strings from `Date.prototype.toISOString()`.
 */
export type EntryKind = 'income' | 'expense'

export interface Wallet {
  id: string
  name: string
  /** ISO 4217, uppercase, e.g. "IDR". */
  currency: string
  archived: boolean
  /** Tombstone; only wallets that never had entries can be deleted. */
  deleted: boolean
  createdAt: string
  updatedAt: string
}

export interface Entry {
  id: string
  walletId: string
  kind: EntryKind
  /** Positive integer, value × 100 in every currency (ADR-0003). */
  amount: number
  /** 1–200 characters, trimmed. */
  description: string
  /** Normalized and unique (see `normalizeTags`). */
  tags: string[]
  /** When the money moved. */
  occurredAt: string
  /** Shared by both halves of a transfer (ADR-0004); null for a plain income or expense. */
  transferId: string | null
  /** Tombstone. */
  deleted: boolean
  createdAt: string
  updatedAt: string
}

export interface LedgerSnapshot {
  wallets: Wallet[]
  entries: Entry[]
  goldHoldings: GoldHolding[]
}

/** The JSON shape of the Drive copy and of a JSON backup. */
export interface LedgerDocument extends LedgerSnapshot {
  format: 'treasury-ledger'
  schemaVersion: 2
  savedAt: string
}
