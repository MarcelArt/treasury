import { canonicalEntry, canonicalWallet } from '#/lib/ledger/document'
import type { LedgerSnapshot } from '#/lib/ledger/types'

export interface MergeResult {
  /** What the Drive copy should contain. */
  merged: LedgerSnapshot
  /** Remote records that are new to, or newer than, the local copy. */
  applyLocally: LedgerSnapshot
  /** The local copy has a record the remote lacks, or a newer one. */
  needsUpload: boolean
}

interface Versioned {
  id: string
  updatedAt: string
}

interface Side<T> {
  merged: T[]
  applyLocally: T[]
  needsUpload: boolean
}

/**
 * The per-record merge of ADR-0002. Wallets and entries are matched by `id`
 * separately; the later `updatedAt` wins, and a tombstone is just a record
 * with `deleted: true`, so a newer delete beats an older edit. On equal
 * timestamps with different content the remote wins, so every device settles
 * on the same record.
 */
export function mergeLedgers(local: LedgerSnapshot, remote: LedgerSnapshot): MergeResult {
  const wallets = mergeRecords(local.wallets, remote.wallets, (w) => JSON.stringify(canonicalWallet(w)))
  const entries = mergeRecords(local.entries, remote.entries, (e) => JSON.stringify(canonicalEntry(e)))
  return {
    merged: { wallets: wallets.merged, entries: entries.merged },
    applyLocally: { wallets: wallets.applyLocally, entries: entries.applyLocally },
    needsUpload: wallets.needsUpload || entries.needsUpload,
  }
}

function mergeRecords<T extends Versioned>(local: T[], remote: T[], fingerprint: (record: T) => string): Side<T> {
  const result: Side<T> = { merged: [], applyLocally: [], needsUpload: false }
  const remoteById = new Map(remote.map((r) => [r.id, r]))

  for (const mine of local) {
    const theirs = remoteById.get(mine.id)
    remoteById.delete(mine.id)
    if (!theirs) {
      result.merged.push(mine)
      result.needsUpload = true
      continue
    }
    const diff = Date.parse(mine.updatedAt) - Date.parse(theirs.updatedAt)
    if (diff > 0) {
      result.merged.push(mine)
      result.needsUpload = true
    } else if (diff < 0 || fingerprint(mine) !== fingerprint(theirs)) {
      result.merged.push(theirs)
      result.applyLocally.push(theirs)
    } else {
      result.merged.push(theirs)
    }
  }

  for (const theirs of remoteById.values()) {
    result.merged.push(theirs)
    result.applyLocally.push(theirs)
  }
  return result
}
