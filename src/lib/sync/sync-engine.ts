import type { LedgerDb, SyncMeta } from '#/lib/db/ledger-db'
import { LedgerRepo } from '#/lib/db/ledger-repo'
import { DriveNotFoundError } from '#/lib/google/drive-client'
import type { DriveClient, DriveFileInfo } from '#/lib/google/drive-client'
import { EMPTY_SNAPSHOT, toLedgerDocument } from '#/lib/ledger/document'
import { ledgerDocumentSchema } from '#/lib/ledger/schema'
import type { LedgerSnapshot } from '#/lib/ledger/types'
import { expireBefore, mergeLedgers } from './merge'

export interface SyncResult {
  uploaded: boolean
  createdFile: boolean
  /** Remote records written to the local copy. */
  appliedLocally: number
  /** The `lastSyncedAt` saved in meta. */
  syncedAt: string
}

/** The Drive file is not a ledger this app can read. Sync stops and never writes over it. */
export class SyncRemoteFormatError extends Error {
  override name = 'SyncRemoteFormatError'
}

export interface SyncDeps {
  db: LedgerDb
  drive: DriveClient
  accountId: string
  /** ISO-8601 UTC, for `savedAt` and `lastSyncedAt`. */
  clock: () => string
}

/**
 * One complete sync of the local copy with the Drive copy (ADR-0002). Runs
 * under a Web Lock per account where the browser has them, so two tabs never
 * sync at once.
 */
export async function runSync(deps: SyncDeps): Promise<SyncResult> {
  const work = () => syncOnce(deps, 1)
  const locks = globalThis.navigator?.locks
  return locks ? locks.request(`treasury-sync:${deps.accountId}`, work) : work()
}

async function syncOnce(deps: SyncDeps, attempt: 1 | 2): Promise<SyncResult> {
  const { db, drive, clock } = deps
  const meta = await db.meta.get('sync')

  // 1. Find the file. Every device takes the oldest, so devices that each
  //    created one on their first sync still converge on the same file.
  let file: DriveFileInfo | null = (await drive.findByRole('ledger'))[0] ?? null

  // 2. Download it.
  let remote = EMPTY_SNAPSHOT
  if (file) {
    try {
      remote = parseRemote(await drive.downloadFile(file.id))
    } catch (e) {
      if (!(e instanceof DriveNotFoundError)) throw e
      file = null // Deleted since the search.
    }
  }

  // 3. Read the local copy, remembering what each row looked like.
  let local = await new LedgerRepo(db).snapshot()
  const seen = {
    wallets: new Map(local.wallets.map((w) => [w.id, w.updatedAt])),
    entries: new Map(local.entries.map((e) => [e.id, e.updatedAt])),
  }

  // 3b. After a Replace import, nothing older than it survives: not on this
  //     device and not in Drive, where another device may have added records.
  const replacedAt = meta?.replacedAt ?? null
  if (replacedAt) {
    local = withRecords(local, await writeTombstones(db, expireBefore(local, remote, replacedAt), seen))
  }

  // 4. Merge.
  const r = mergeLedgers(local, remote)

  // 5. Apply the remote winners, except over rows edited since step 3.
  const appliedLocally = await applyRemote(db, r.applyLocally, seen)

  // 6. Upload.
  let folderId = meta?.driveFolderId ?? null
  let version = file?.version ?? null
  let uploaded = false
  let createdFile = false
  if (r.needsUpload || !file) {
    const body = JSON.stringify(toLedgerDocument(r.merged, clock()))
    if (file) {
      const current = await fileInfoOrNull(drive, file.id)
      if (current && !current.trashed && current.version !== file.version && attempt === 1) {
        // Another device wrote since the download: merge its version too.
        return syncOnce(deps, 2)
      }
      if (!current || current.trashed) file = null
    }
    if (file) {
      try {
        version = (await drive.updateLedgerFile(file.id, body)).version
      } catch (e) {
        if (!(e instanceof DriveNotFoundError)) throw e
        file = null
      }
    }
    if (!file) {
      const folders = await drive.findByRole('folder')
      folderId = (folders.find((f) => f.id === folderId) ?? folders[0] ?? (await drive.createFolder())).id
      file = await drive.createLedgerFile(folderId, body)
      version = file.version
      createdFile = true
    }
    uploaded = true
  }

  // 7. Whatever now matches the Drive copy is no longer waiting.
  await clearDirty(db, r.merged)

  // 8. Remember where the file is.
  const syncedAt = clock()
  const next: SyncMeta = {
    key: 'sync',
    driveFolderId: folderId,
    driveFileId: file.id,
    remoteVersion: version,
    lastSyncedAt: syncedAt,
  }
  await db.transaction('rw', db.meta, async () => {
    // A Replace made while this sync ran still waits for the next one.
    const later = (await db.meta.get('sync'))?.replacedAt
    await db.meta.put(later && later !== replacedAt ? { ...next, replacedAt: later } : next)
  })
  return { uploaded, createdFile, appliedLocally, syncedAt }
}

function parseRemote(text: string): LedgerSnapshot {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new SyncRemoteFormatError('The Drive file is not JSON')
  }
  const parsed = ledgerDocumentSchema.safeParse(json)
  if (!parsed.success) throw new SyncRemoteFormatError(`The Drive file is not a Treasury ledger: ${parsed.error.message}`)
  return { wallets: parsed.data.wallets, entries: parsed.data.entries, goldHoldings: parsed.data.goldHoldings }
}

async function fileInfoOrNull(drive: DriveClient, id: string) {
  try {
    return await drive.getFileInfo(id)
  } catch (e) {
    if (e instanceof DriveNotFoundError) return null
    throw e
  }
}

async function applyRemote(
  db: LedgerDb,
  apply: LedgerSnapshot,
  seen: { wallets: Map<string, string>; entries: Map<string, string> },
): Promise<number> {
  if (apply.wallets.length === 0 && apply.entries.length === 0) return 0
  return db.transaction('rw', db.wallets, db.entries, async () => {
    const wallets = unchangedSince(apply.wallets, await db.wallets.bulkGet(apply.wallets.map((w) => w.id)), seen.wallets)
    const entries = unchangedSince(apply.entries, await db.entries.bulkGet(apply.entries.map((e) => e.id)), seen.entries)
    await db.wallets.bulkPut(wallets.map((w) => ({ ...w, dirty: 0 as const })))
    await db.entries.bulkPut(entries.map((e) => ({ ...e, dirty: 0 as const })))
    return wallets.length + entries.length
  })
}

/** Writes the tombstones as dirty local rows, except over rows edited since step 3. Returns those written. */
async function writeTombstones(
  db: LedgerDb,
  tombstones: LedgerSnapshot,
  seen: { wallets: Map<string, string>; entries: Map<string, string> },
): Promise<LedgerSnapshot> {
  if (tombstones.wallets.length === 0 && tombstones.entries.length === 0) return EMPTY_SNAPSHOT
  return db.transaction('rw', db.wallets, db.entries, async () => {
    const wallets = unchangedSince(tombstones.wallets, await db.wallets.bulkGet(tombstones.wallets.map((w) => w.id)), seen.wallets)
    const entries = unchangedSince(tombstones.entries, await db.entries.bulkGet(tombstones.entries.map((e) => e.id)), seen.entries)
    await db.wallets.bulkPut(wallets.map((w) => ({ ...w, dirty: 1 as const })))
    await db.entries.bulkPut(entries.map((e) => ({ ...e, dirty: 1 as const })))
    for (const w of wallets) seen.wallets.set(w.id, w.updatedAt)
    for (const e of entries) seen.entries.set(e.id, e.updatedAt)
    return { wallets, entries, goldHoldings: [] }
  })
}

/** `base` with `changed` written over it by id. */
function withRecords(base: LedgerSnapshot, changed: LedgerSnapshot): LedgerSnapshot {
  const over = <T extends { id: string }>(rows: T[], next: T[]) => [
    ...new Map([...rows, ...next].map((r) => [r.id, r])).values(),
  ]
  return {
    wallets: over(base.wallets, changed.wallets),
    entries: over(base.entries, changed.entries),
    goldHoldings: over(base.goldHoldings, changed.goldHoldings),
  }
}

/** The records whose local row is still as the snapshot saw it, or still absent. */
function unchangedSince<T extends { id: string }>(
  records: T[],
  rows: ({ updatedAt: string } | undefined)[],
  seen: Map<string, string>,
): T[] {
  return records.filter((record, i) => rows[i]?.updatedAt === seen.get(record.id))
}

async function clearDirty(db: LedgerDb, merged: LedgerSnapshot): Promise<void> {
  const walletTimes = new Map(merged.wallets.map((w) => [w.id, w.updatedAt]))
  const entryTimes = new Map(merged.entries.map((e) => [e.id, e.updatedAt]))
  await db.transaction('rw', db.wallets, db.entries, async () => {
    await db.wallets
      .where('dirty')
      .equals(1)
      .filter((w) => walletTimes.get(w.id) === w.updatedAt)
      .modify({ dirty: 0 })
    await db.entries
      .where('dirty')
      .equals(1)
      .filter((e) => entryTimes.get(e.id) === e.updatedAt)
      .modify({ dirty: 0 })
  })
}
