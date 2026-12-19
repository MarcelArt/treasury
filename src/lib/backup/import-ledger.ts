import type { LedgerDb, SyncMeta } from '#/lib/db/ledger-db'
import { compareStrings } from '#/lib/ledger/compare'
import { canonicalEntry, canonicalGoldHolding, canonicalWallet } from '#/lib/ledger/document'
import { newId } from '#/lib/ledger/ids'
import type { LedgerSnapshot, Wallet } from '#/lib/ledger/types'
import { mergeLedgers } from '#/lib/sync/merge'

export type ImportMode = 'merge' | 'replace'
export type BackupFormat = 'json' | 'csv'

/** Counted by what the person sees: a record that becomes live, changes while live, or stops being live. */
export interface ImportCounts {
  added: number
  updated: number
  removed: number
}

export interface ImportReport {
  wallets: ImportCounts
  entries: ImportCounts
  goldHoldings: ImportCounts
}

export interface ImportPlan {
  /** The records to write, each marked dirty. */
  writes: LedgerSnapshot
  report: ImportReport
}

const EMPTY_SYNC_META: SyncMeta = {
  key: 'sync',
  driveFolderId: null,
  driveFileId: null,
  remoteVersion: null,
  lastSyncedAt: null,
}

/**
 * What an import would write, without writing it; the dialog uses it to say
 * what Replace removes.
 *
 * - **merge**: `mergeLedgers(local, imported)`; the file's records that are
 *   new or newer are written, and newer local records stay as they are.
 * - **replace**: every local record the file lacks becomes a tombstone, and
 *   every record of the file is written as it is there (tombstones too). All
 *   of them get `updatedAt = now`, which is newer than anything in Drive.
 *
 * A CSV's wallets are first matched to the local ones (`matchCsvWallets`).
 */
export function planImport(
  local: LedgerSnapshot,
  imported: LedgerSnapshot,
  mode: ImportMode,
  now: string,
  format: BackupFormat = 'json',
): ImportPlan {
  const source = format === 'csv' ? matchCsvWallets(local, imported, mode) : imported
  let writes: LedgerSnapshot
  if (mode === 'merge') {
    const merged = mergeLedgers(local, source).applyLocally
    writes = format === 'csv' ? { ...merged, goldHoldings: [] } : merged
  } else {
    const keepWallets = new Set(source.wallets.map((w) => w.id))
    const keepEntries = new Set(source.entries.map((e) => e.id))
    const keepGoldHoldings = new Set(source.goldHoldings.map((h) => h.id))
    writes = {
      wallets: [
        ...local.wallets.filter((w) => !keepWallets.has(w.id)).map((w) => ({ ...w, deleted: true, updatedAt: now })),
        ...source.wallets.map((w) => ({ ...w, updatedAt: now })),
      ],
      entries: [
        ...local.entries.filter((e) => !keepEntries.has(e.id)).map((e) => ({ ...e, deleted: true, updatedAt: now })),
        ...source.entries.map((e) => ({ ...e, updatedAt: now })),
      ],
      // Entries-only CSV imports never overwrite or tombstone the user's gold portfolio.
      goldHoldings:
        format === 'csv'
          ? []
          : [
              ...local.goldHoldings
                .filter((h) => !keepGoldHoldings.has(h.id))
                .map((h) => ({ ...h, deleted: true, updatedAt: now })),
              ...source.goldHoldings.map((h) => ({ ...h, updatedAt: now })),
            ],
    }
  }
  return {
    writes,
    report: {
      wallets: countChanges(local.wallets, writes.wallets, canonicalWallet),
      entries: countChanges(local.entries, writes.entries, canonicalEntry),
      goldHoldings: countChanges(local.goldHoldings, writes.goldHoldings, canonicalGoldHolding),
    },
  }
}

function countChanges<T extends { id: string; deleted: boolean; updatedAt: string }>(
  local: readonly T[],
  writes: readonly T[],
  canonical: (record: T) => T,
): ImportCounts {
  const before = new Map(local.map((r) => [r.id, r]))
  const content = (r: T) => JSON.stringify({ ...canonical(r), updatedAt: '' })
  const counts: ImportCounts = { added: 0, updated: 0, removed: 0 }
  for (const record of writes) {
    const old = before.get(record.id)
    const wasLive = old !== undefined && !old.deleted
    if (!wasLive && !record.deleted) counts.added += 1
    else if (wasLive && record.deleted) counts.removed += 1
    else if (wasLive && content(old) !== content(record)) counts.updated += 1
  }
  return counts
}

/**
 * A CSV can't say whether a wallet is archived, so its wallets are matched to
 * the local ones instead of written over them: by id when the currency
 * agrees, then by name and currency (active wallets before archived ones).
 * Each local wallet takes at most one wallet of the file. In merge mode a
 * matched wallet stays as it is locally; in replace mode the file's version
 * is written under the local id. Entries follow their wallet. A file wallet
 * whose id belongs to a local wallet of another currency gets a new id.
 */
function matchCsvWallets(local: LedgerSnapshot, imported: LedgerSnapshot, mode: ImportMode): LedgerSnapshot {
  const live = local.wallets.filter((w) => !w.deleted)
  const liveById = new Map(live.map((w) => [w.id, w]))
  const match = new Map<string, Wallet>()
  const claimed = new Set<string>()
  const claim = (fileId: string, mine: Wallet) => {
    match.set(fileId, mine)
    claimed.add(mine.id)
  }

  for (const w of imported.wallets) {
    const mine = liveById.get(w.id)
    if (mine && mine.currency === w.currency) claim(w.id, mine)
  }
  const candidates = [...live].sort(
    (a, b) => Number(a.archived) - Number(b.archived) || compareStrings(a.createdAt, b.createdAt) || compareStrings(a.id, b.id),
  )
  for (const w of imported.wallets) {
    if (match.has(w.id)) continue
    const mine = candidates.find((c) => !claimed.has(c.id) && c.name === w.name && c.currency === w.currency)
    if (mine) claim(w.id, mine)
  }

  const wallets: Wallet[] = []
  const remap = new Map<string, string>()
  for (const w of imported.wallets) {
    const mine = match.get(w.id)
    const id = mine ? mine.id : liveById.has(w.id) ? newId() : w.id
    if (id !== w.id) remap.set(w.id, id)
    // The CSV has no creation time for a wallet, so a matched one keeps its own.
    if (!mine) wallets.push({ ...w, id })
    else if (mode === 'replace') wallets.push({ ...w, id, createdAt: mine.createdAt })
  }
  const entries = imported.entries.map((e) => {
    const walletId = remap.get(e.walletId)
    return walletId ? { ...e, walletId } : e
  })
  return { wallets, entries, goldHoldings: [] }
}

/**
 * Writes an import to the local copy in one transaction, every written record
 * marked dirty because Drive doesn't have it yet. The caller then asks for a
 * sync.
 *
 * Replace also saves its time as `replacedAt`: the next sync removes every
 * record older than that, including records only Drive has, so the Drive copy
 * ends up equal to the file. A merge made before that sync stamps its records
 * with `now`, so they survive it.
 */
export async function importLedger(
  db: LedgerDb,
  imported: LedgerSnapshot,
  mode: ImportMode,
  clock: () => string,
  opts: { format?: BackupFormat } = {},
): Promise<ImportReport> {
  return db.transaction('rw', db.wallets, db.entries, db.goldHoldings, db.meta, async () => {
    const [wallets, entries, goldHoldings, meta] = await Promise.all([
      db.wallets.toArray(),
      db.entries.toArray(),
      db.goldHoldings.toArray(),
      db.meta.get('sync'),
    ])
    const local: LedgerSnapshot = {
      wallets: wallets.map(canonicalWallet),
      entries: entries.map(canonicalEntry),
      goldHoldings: goldHoldings.map(canonicalGoldHolding),
    }
    const now = clock()
    const { writes, report } = planImport(local, imported, mode, now, opts.format)
    const stamp = mode === 'merge' && meta?.replacedAt ? now : null
    await db.wallets.bulkPut(writes.wallets.map((w) => ({ ...w, updatedAt: stamp ?? w.updatedAt, dirty: 1 as const })))
    await db.entries.bulkPut(writes.entries.map((e) => ({ ...e, updatedAt: stamp ?? e.updatedAt, dirty: 1 as const })))
    await db.goldHoldings.bulkPut(
      writes.goldHoldings.map((h) => ({ ...h, updatedAt: stamp ?? h.updatedAt, dirty: 1 as const })),
    )
    if (mode === 'replace') {
      const nextMeta: SyncMeta = { ...(meta ?? EMPTY_SYNC_META), replacedAt: now }
      if (opts.format === 'csv') nextMeta.replacedExcludesGold = true
      else delete nextMeta.replacedExcludesGold
      await db.meta.put(nextMeta)
    }
    return report
  })
}
