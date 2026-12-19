import { describe, expect, it, onTestFinished } from 'vitest'
import { FakeDrive } from '#/test/fakes/fake-drive'
import { DriveNotFoundError } from '#/lib/google/drive-client'
import { LedgerDb } from '#/lib/db/ledger-db'
import { LedgerRepo } from '#/lib/db/ledger-repo'
import { toLedgerDocument } from '#/lib/ledger/document'
import { ledgerDocumentSchema } from '#/lib/ledger/schema'
import type { LedgerSnapshot } from '#/lib/ledger/types'
import { SyncRemoteFormatError, runSync } from './sync-engine'

const T0 = '2026-03-01T10:00:00.000Z'
const T1 = '2026-03-01T11:00:00.000Z'
const T2 = '2026-03-01T12:00:00.000Z'
const T3 = '2026-03-01T13:00:00.000Z'

/** A device: its own local copy and clock, sharing `drive` with the others. */
function device(drive: FakeDrive) {
  let now = T0
  const clock = () => now
  const db = new LedgerDb(`test-${crypto.randomUUID()}`)
  onTestFinished(() => db.delete())
  const repo = new LedgerRepo(db, clock)
  return {
    db,
    repo,
    at(iso: string) {
      now = iso
    },
    sync: () => runSync({ db, drive, accountId: 'p1', clock }),
  }
}

/** Sorted by id, as the Drive copy is, so two snapshots compare equal. */
function sorted(s: LedgerSnapshot): LedgerSnapshot {
  const doc = toLedgerDocument(s, T0)
  return { wallets: doc.wallets, entries: doc.entries, goldHoldings: doc.goldHoldings }
}

async function seed(repo: LedgerRepo) {
  const wallet = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
  const x = await repo.addEntry({ walletId: wallet.id, kind: 'expense', amount: 25_000, description: 'Kopi', tags: [] })
  return { wallet, x }
}

describe('runSync', () => {
  it('(a) first sync creates the .treasury folder and treasury-data.json holding the local copy', async () => {
    const drive = new FakeDrive()
    const a = device(drive)
    await seed(a.repo)

    const result = await a.sync()

    expect(result).toMatchObject({ uploaded: true, createdFile: true, appliedLocally: 0, syncedAt: T0 })
    const [folder] = drive.filesWithRole('folder')
    const [file] = drive.filesWithRole('ledger')
    expect(folder).toMatchObject({ name: '.treasury', mimeType: 'application/vnd.google-apps.folder' })
    expect(file).toMatchObject({ name: 'treasury-data.json', parents: [folder.id], appProperties: { treasuryRole: 'ledger' } })
    const doc = ledgerDocumentSchema.parse(JSON.parse(file.content))
    expect({ wallets: doc.wallets, entries: doc.entries, goldHoldings: doc.goldHoldings }).toEqual(
      sorted(await a.repo.snapshot()),
    )
    expect(await a.repo.pendingCount()).toBe(0)
    expect(await a.db.meta.get('sync')).toEqual({
      key: 'sync',
      driveFolderId: folder.id,
      driveFileId: file.id,
      remoteVersion: '1',
      lastSyncedAt: T0,
    })
  })

  it('(b) a new device receives the ledger without uploading', async () => {
    const drive = new FakeDrive()
    const a = device(drive)
    const b = device(drive)
    await seed(a.repo)
    await a.sync()

    const result = await b.sync()

    expect(result).toMatchObject({ uploaded: false, createdFile: false, appliedLocally: 2 })
    expect(sorted(await b.repo.snapshot())).toEqual(sorted(await a.repo.snapshot()))
    expect(await b.repo.pendingCount()).toBe(0)
    expect(drive.calls).not.toContain('updateLedgerFile')
  })

  it('(c) the later edit of the same entry wins on both devices and in the file', async () => {
    const drive = new FakeDrive()
    const a = device(drive)
    const b = device(drive)
    const { x } = await seed(a.repo)
    await a.sync()
    await b.sync()

    a.at(T1)
    await a.repo.updateEntry(x.id, { description: 'From A' })
    b.at(T2)
    await b.repo.updateEntry(x.id, { description: 'From B' })
    await a.sync()
    await b.sync()
    await a.sync()

    expect((await a.repo.snapshot()).entries.find((e) => e.id === x.id)?.description).toBe('From B')
    expect((await b.repo.snapshot()).entries.find((e) => e.id === x.id)?.description).toBe('From B')
    expect(drive.ledger().entries.find((e) => e.id === x.id)?.description).toBe('From B')
    expect(await a.repo.pendingCount()).toBe(0)
    expect(await b.repo.pendingCount()).toBe(0)
  })

  it('(d) a delete reaches the other device as a tombstone', async () => {
    const drive = new FakeDrive()
    const a = device(drive)
    const b = device(drive)
    const { wallet } = await seed(a.repo)
    const y = await a.repo.addEntry({ walletId: wallet.id, kind: 'income', amount: 500, description: 'Y', tags: [] })
    await a.sync()
    await b.sync()

    a.at(T1)
    await a.repo.deleteEntry(y.id)
    await a.sync()
    await b.sync()

    expect(await b.db.entries.get(y.id)).toMatchObject({ deleted: true, updatedAt: T1, dirty: 0 })
  })

  it('(e) an edit made during the sync is kept and stays waiting', async () => {
    const drive = new FakeDrive()
    const a = device(drive)
    const { x } = await seed(a.repo)
    await a.sync()
    a.at(T1)
    await a.repo.updateEntry(x.id, { description: 'Before' })
    drive.onBeforeUpload = async () => {
      a.at(T2)
      await a.repo.updateEntry(x.id, { description: 'During' })
    }

    await a.sync()

    expect(await a.db.entries.get(x.id)).toMatchObject({ description: 'During', updatedAt: T2, dirty: 1 })
    expect(drive.ledger().entries.find((e) => e.id === x.id)?.description).toBe('Before')

    await a.sync()
    expect(drive.ledger().entries.find((e) => e.id === x.id)?.description).toBe('During')
    expect(await a.repo.pendingCount()).toBe(0)
  })

  it('(f) when another device writes before the upload, it downloads again and keeps both changes', async () => {
    const drive = new FakeDrive()
    const a = device(drive)
    const { wallet, x } = await seed(a.repo)
    await a.sync()
    const [file] = drive.filesWithRole('ledger')

    a.at(T1)
    await a.repo.updateEntry(x.id, { description: 'From A' })
    const z = { ...drive.ledger().entries[0], id: 'entry-from-b', walletId: wallet.id, description: 'From B', updatedAt: T1 }
    drive.onBeforeUpload = async () => {
      const remote = drive.ledger()
      drive.bumpVersion(file.id, JSON.stringify({ ...remote, entries: [...remote.entries, z] }))
    }
    drive.calls.length = 0

    await a.sync()

    expect(drive.calls.filter((c) => c === 'downloadFile')).toHaveLength(2)
    const entries = drive.ledger().entries
    expect(entries.find((e) => e.id === x.id)?.description).toBe('From A')
    expect(entries.find((e) => e.id === z.id)?.description).toBe('From B')
    expect(await a.db.entries.get(z.id)).toMatchObject({ description: 'From B', dirty: 0 })
    expect(await a.repo.pendingCount()).toBe(0)
  })

  it('(g) a trashed folder and file are recreated from the local copy', async () => {
    const drive = new FakeDrive()
    const a = device(drive)
    await seed(a.repo)
    await a.sync()
    const [oldFolder] = drive.filesWithRole('folder')
    const [oldFile] = drive.filesWithRole('ledger')
    drive.trash(oldFolder.id)
    drive.trash(oldFile.id)

    const result = await a.sync()

    expect(result).toMatchObject({ uploaded: true, createdFile: true })
    const [folder] = drive.filesWithRole('folder')
    const [file] = drive.filesWithRole('ledger')
    expect(folder.id).not.toBe(oldFolder.id)
    expect(file.id).not.toBe(oldFile.id)
    expect(file.parents).toEqual([folder.id])
    const doc = drive.ledger()
    expect({ wallets: doc.wallets, entries: doc.entries, goldHoldings: doc.goldHoldings }).toEqual(
      sorted(await a.repo.snapshot()),
    )
    expect(await a.db.meta.get('sync')).toMatchObject({ driveFolderId: folder.id, driveFileId: file.id })
  })

  it('(h) a file that is not a ledger stops the sync and is never written over', async () => {
    const drive = new FakeDrive()
    const a = device(drive)
    const { x } = await seed(a.repo)
    await a.sync()
    const [file] = drive.filesWithRole('ledger')
    a.at(T1)
    await a.repo.updateEntry(x.id, { description: 'Edited' })

    for (const content of ['hello', '{"format":"something-else"}']) {
      drive.bumpVersion(file.id, content)
      drive.calls.length = 0

      await expect(a.sync()).rejects.toBeInstanceOf(SyncRemoteFormatError)

      expect(drive.calls).not.toContain('updateLedgerFile')
      expect(drive.calls).not.toContain('createLedgerFile')
      expect(drive.files.get(file.id)?.content).toBe(content)
      expect(await a.repo.pendingCount()).toBe(1)
    }
  })

  it('(i) a renamed file is still found and updated, with no duplicate', async () => {
    const drive = new FakeDrive()
    const a = device(drive)
    const { x } = await seed(a.repo)
    await a.sync()
    const [file] = drive.filesWithRole('ledger')
    drive.rename(file.id, 'x.json')
    a.at(T1)
    await a.repo.updateEntry(x.id, { description: 'Renamed file' })
    drive.calls.length = 0

    await a.sync()

    expect(drive.calls).not.toContain('createLedgerFile')
    expect(drive.filesWithRole('ledger')).toHaveLength(1)
    expect(drive.files.get(file.id)).toMatchObject({ name: 'x.json', version: 2 })
    expect(drive.ledger().entries.find((e) => e.id === x.id)?.description).toBe('Renamed file')
  })

  it('(j) two devices that each created a file on their first sync converge on the oldest one', async () => {
    const drive = new FakeDrive()
    const a = device(drive)
    const b = device(drive)
    await seed(a.repo)
    b.at(T3)
    await b.repo.createWallet({ name: 'Catering', currency: 'IDR' })
    // B's first sync lands between A's search and A's upload.
    drive.onBeforeUpload = async () => {
      await b.sync()
    }
    await a.sync()
    expect(drive.filesWithRole('ledger')).toHaveLength(2)
    const [oldest] = drive.filesWithRole('ledger')

    await a.sync()
    await b.sync()

    expect(sorted(await b.repo.snapshot())).toEqual(sorted(await a.repo.snapshot()))
    expect((await a.repo.snapshot()).wallets.map((w) => w.name).sort()).toEqual(['Catering', 'Personal'])
    const doc = JSON.parse(drive.files.get(oldest.id)?.content ?? '') as LedgerSnapshot
    expect(sorted(doc)).toEqual(sorted(await a.repo.snapshot()))
    expect(await a.db.meta.get('sync')).toMatchObject({ driveFileId: oldest.id })
    expect(await b.db.meta.get('sync')).toMatchObject({ driveFileId: oldest.id })
  })

  it('treats a file deleted between search and download as missing, and reuses the folder', async () => {
    const drive = new FakeDrive()
    const a = device(drive)
    await seed(a.repo)
    await a.sync()
    const [folder] = drive.filesWithRole('folder')
    drive.fail(new DriveNotFoundError('File not found', 404), { method: 'downloadFile' })

    await expect(a.sync()).resolves.toMatchObject({ uploaded: true, createdFile: true })

    expect(drive.filesWithRole('folder')).toEqual([folder])
    expect(drive.calls).not.toContain('getFileInfo')
  })

  it('after a Replace, removes records older than it, even ones only Drive has, then forgets the Replace', async () => {
    const drive = new FakeDrive()
    const a = device(drive)
    const b = device(drive)
    const { wallet } = await seed(a.repo)
    await a.sync()
    await b.sync()
    b.at(T1)
    await b.repo.addEntry({ walletId: wallet.id, kind: 'income', amount: 500, description: 'From B', tags: [] })
    await b.sync()
    // Device A replaces its ledger with one that only has the wallet, then syncs.
    await a.db.meta.update('sync', { replacedAt: T2 })
    await a.db.wallets.update(wallet.id, { updatedAt: T2, dirty: 1 })
    a.at(T3)

    await a.sync()

    expect(drive.ledger().entries.every((e) => e.deleted && e.updatedAt === T2)).toBe(true)
    expect(drive.ledger().wallets).toMatchObject([{ id: wallet.id, deleted: false }])
    expect((await a.db.meta.get('sync'))?.replacedAt).toBeUndefined()
    await b.sync()
    expect((await b.repo.snapshot()).entries.filter((e) => !e.deleted)).toEqual([])
  })

  it('keeps a Replace made while a sync runs for the next sync', async () => {
    const drive = new FakeDrive()
    const a = device(drive)
    await seed(a.repo)
    drive.onBeforeUpload = async () => {
      await a.db.meta.put({
        key: 'sync',
        driveFolderId: null,
        driveFileId: null,
        remoteVersion: null,
        lastSyncedAt: null,
        replacedAt: T2,
      })
    }

    await a.sync()

    expect(await a.db.meta.get('sync')).toMatchObject({ replacedAt: T2, lastSyncedAt: T0 })
  })

  it('upgrades a schemaVersion 1 Drive file to schemaVersion 2 while preserving local gold holdings', async () => {
    const drive = new FakeDrive()
    const a = device(drive)
    const { wallet, x } = await seed(a.repo)
    // Seed Drive with a legacy schemaVersion 1 file (no goldHoldings property).
    const folder = drive.addFile({
      name: '.treasury',
      mimeType: 'application/vnd.google-apps.folder',
      appProperties: { treasuryRole: 'folder' },
    })
    drive.addFile({
      name: 'treasury-data.json',
      parents: [folder.id],
      appProperties: { treasuryRole: 'ledger' },
      content: JSON.stringify({
        format: 'treasury-ledger',
        schemaVersion: 1,
        savedAt: T0,
        wallets: [wallet],
        entries: [x],
      }),
    })

    a.at(T1)
    const holding = await a.repo.addGoldHolding({ brand: 'antam', weightGrams: 5, buyPrice: 8_000_000_00 })

    const result = await a.sync()
    expect(result.uploaded).toBe(true)
    const remoteDoc = drive.ledger()
    expect(remoteDoc.schemaVersion).toBe(2)
    expect(remoteDoc.goldHoldings.map((h) => h.id)).toEqual([holding.id])
    expect(await a.repo.pendingCount()).toBe(0)
  })

  it('merges gold holdings edited and deleted across two devices record-by-record', async () => {
    const drive = new FakeDrive()
    const a = device(drive)
    const b = device(drive)
    const h1 = await a.repo.addGoldHolding({ brand: 'antam', weightGrams: 1, buyPrice: 1_700_000_00, note: 'Initial' })
    const h2 = await a.repo.addGoldHolding({ brand: 'ubs', weightGrams: 5, buyPrice: 8_000_000_00 })
    await a.sync()
    await b.sync()

    a.at(T1)
    await a.repo.updateGoldHolding(h1.id, { note: 'From A' })
    b.at(T2)
    await b.repo.updateGoldHolding(h1.id, { note: 'From B' })
    await b.repo.deleteGoldHolding(h2.id)

    await a.sync()
    await b.sync()
    await a.sync()

    const aHoldings = (await a.repo.snapshot()).goldHoldings
    const bHoldings = (await b.repo.snapshot()).goldHoldings
    expect(aHoldings.find((h) => h.id === h1.id)?.note).toBe('From B')
    expect(bHoldings.find((h) => h.id === h1.id)?.note).toBe('From B')
    expect(aHoldings.find((h) => h.id === h2.id)?.deleted).toBe(true)
    expect(await a.repo.pendingCount()).toBe(0)
    expect(await b.repo.pendingCount()).toBe(0)
  })
})
