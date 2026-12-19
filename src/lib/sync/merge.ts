import { canonicalEntry, canonicalGoldHolding, canonicalWallet } from '#/lib/ledger/document'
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
  const goldHoldings = mergeRecords(local.goldHoldings, remote.goldHoldings, (h) =>
    JSON.stringify(canonicalGoldHolding(h)),
  )
  return {
    merged: { wallets: wallets.merged, entries: entries.merged, goldHoldings: goldHoldings.merged },
    applyLocally: {
      wallets: wallets.applyLocally,
      entries: entries.applyLocally,
      goldHoldings: goldHoldings.applyLocally,
    },
    needsUpload: wallets.needsUpload || entries.needsUpload || goldHoldings.needsUpload,
  }
}

/**
 * After a Replace import (step 14) every record the file kept, and every
 * tombstone the replace made, carries the replace time. So any live record
 * older than that, on this device or only in Drive, was not in the file:
 * this returns the winning version of each as a tombstone stamped with
 * `replacedAt`. A wallet stays while an entry that survives still uses it.
 */
export function expireBefore(
  local: LedgerSnapshot,
  remote: LedgerSnapshot,
  replacedAt: string,
  opts: { includeGoldHoldings?: boolean } = {},
): LedgerSnapshot {
  const includeGoldHoldings = opts.includeGoldHoldings ?? true
  const cutoff = Date.parse(replacedAt)
  const expires = (r: { deleted: boolean; updatedAt: string }) => !r.deleted && Date.parse(r.updatedAt) < cutoff
  const entries = winners(local.entries, remote.entries)
  const inUse = new Set(entries.filter((e) => !e.deleted && !expires(e)).map((e) => e.walletId))
  const wallets = winners(local.wallets, remote.wallets).filter((w) => expires(w) && !inUse.has(w.id))
  const goldHoldings = includeGoldHoldings
    ? winners(local.goldHoldings, remote.goldHoldings).filter(expires)
    : []
  return {
    wallets: wallets.map((w) => ({ ...w, deleted: true, updatedAt: replacedAt })),
    entries: entries.filter(expires).map((e) => ({ ...e, deleted: true, updatedAt: replacedAt })),
    goldHoldings: goldHoldings.map((h) => ({ ...h, deleted: true, updatedAt: replacedAt })),
  }
}

/** Each record's winning version under `mergeLedgers`' rules (later wins, remote on ties). */
function winners<T extends Versioned>(local: T[], remote: T[]): T[] {
  const byId = new Map(local.map((r) => [r.id, r]))
  for (const theirs of remote) {
    const mine = byId.get(theirs.id)
    if (!mine || Date.parse(theirs.updatedAt) >= Date.parse(mine.updatedAt)) byId.set(theirs.id, theirs)
  }
  return [...byId.values()]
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
