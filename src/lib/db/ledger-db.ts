import Dexie, { type EntityTable } from 'dexie'
import type { GoldHolding } from '#/lib/gold/types'
import type { Entry, Wallet } from '#/lib/ledger/types'

/**
 * The local copy (ADR-0002): one IndexedDB database per Google account.
 * `dirty` marks a record that changed since the last successful sync.
 * IndexedDB cannot index booleans, so it is stored as 0 | 1.
 */
export type StoredWallet = Wallet & { dirty: 0 | 1 }
export type StoredEntry = Entry & { dirty: 0 | 1 }
export type StoredGoldHolding = GoldHolding & { dirty: 0 | 1 }

export interface SyncMeta {
  key: 'sync'
  driveFolderId: string | null
  driveFileId: string | null
  /** Drive file `version` at the last successful sync. */
  remoteVersion: string | null
  lastSyncedAt: string | null
  /**
   * Set by a Replace import (step 14) until the next successful sync, which
   * removes every record older than it, here and in Drive.
   */
  replacedAt?: string
  /**
   * True when the Replace came from an entries-only CSV, so the next sync
   * expires wallets and entries without tombstoning gold holdings.
   */
  replacedExcludesGold?: boolean
}

export class LedgerDb extends Dexie {
  // `declare`, not `!`: the ES2022 target turns on useDefineForClassFields,
  // and a defined field would shadow the tables Dexie sets up in super().
  declare wallets: EntityTable<StoredWallet, 'id'>
  declare entries: EntityTable<StoredEntry, 'id'>
  declare goldHoldings: EntityTable<StoredGoldHolding, 'id'>
  declare meta: EntityTable<SyncMeta, 'key'>

  constructor(name: string) {
    super(name)
    this.version(1).stores({
      wallets: 'id, dirty, updatedAt',
      entries: 'id, walletId, occurredAt, transferId, *tags, dirty, updatedAt, [walletId+occurredAt]',
      meta: 'key',
    })
    this.version(2).stores({
      wallets: 'id, dirty, updatedAt',
      entries: 'id, walletId, occurredAt, transferId, *tags, dirty, updatedAt, [walletId+occurredAt]',
      goldHoldings: 'id, brand, purchasedAt, linkedEntryId, dirty, updatedAt',
      meta: 'key',
    })
  }
}

export const ledgerDbName = (accountId: string) => `treasury-${accountId}`
export const openLedgerDb = (accountId: string) => new LedgerDb(ledgerDbName(accountId))
export const deleteLedgerDb = (accountId: string) => Dexie.delete(ledgerDbName(accountId))
