import { describe, expect, it, onTestFinished } from 'vitest'
import { makeGoldHolding } from '#/test/factories'
import { FakeDrive } from '#/test/fakes/fake-drive'
import { LedgerDb } from '#/lib/db/ledger-db'
import { LedgerRepo } from '#/lib/db/ledger-repo'
import { FOLDER_MIME_TYPE, FOLDER_NAME, LEDGER_FILE_NAME } from '#/lib/google/drive-client'
import { toLedgerDocument } from '#/lib/ledger/document'
import type { Entry, LedgerSnapshot, Wallet } from '#/lib/ledger/types'
import { runSync } from '#/lib/sync/sync-engine'
import { exportEntriesCsv, parseLedgerCsv } from './csv-backup'
import { importLedger, planImport } from './import-ledger'

const T0 = '2026-03-01T10:00:00.000Z'
const T1 = '2026-03-01T11:00:00.000Z'
const T2 = '2026-03-01T12:00:00.000Z'
const NOW = '2026-03-02T09:00:00.000Z'
const LATER = '2026-03-02T10:00:00.000Z'

function setup() {
  let now = T0
  const clock = () => now
  const db = new LedgerDb(`test-${crypto.randomUUID()}`)
  onTestFinished(() => db.delete())
  return {
    db,
    repo: new LedgerRepo(db, clock),
    clock,
    at(iso: string) {
      now = iso
    },
  }
}

const wallet = (id: string, overrides: Partial<Wallet> = {}): Wallet => ({
  id,
  name: id,
  currency: 'IDR',
  archived: false,
  deleted: false,
  createdAt: T0,
  updatedAt: T0,
  ...overrides,
})

const entry = (id: string, overrides: Partial<Entry> = {}): Entry => ({
  id,
  walletId: 'w',
  kind: 'expense',
  amount: 1_000,
  description: id,
  tags: [],
  occurredAt: T0,
  transferId: null,
  deleted: false,
  createdAt: T0,
  updatedAt: T0,
  ...overrides,
})

/** Rows as stored, `dirty` included, by id. */
async function rows(db: LedgerDb) {
  const [wallets, entries, goldHoldings] = await Promise.all([
    db.wallets.toArray(),
    db.entries.toArray(),
    db.goldHoldings.toArray(),
  ])
  return {
    wallets: Object.fromEntries(wallets.map((w) => [w.id, w])),
    entries: Object.fromEntries(entries.map((e) => [e.id, e])),
    goldHoldings: Object.fromEntries(goldHoldings.map((h) => [h.id, h])),
  }
}

async function put(db: LedgerDb, s: LedgerSnapshot) {
  await db.wallets.bulkPut(s.wallets.map((w) => ({ ...w, dirty: 0 as const })))
  await db.entries.bulkPut(s.entries.map((e) => ({ ...e, dirty: 0 as const })))
  await db.goldHoldings.bulkPut(s.goldHoldings.map((h) => ({ ...h, dirty: 0 as const })))
}

describe('importLedger', () => {
  it('(a) merge keeps a newer local edit and adds what is new, marked dirty', async () => {
    const { db, clock, at } = setup()
    await put(db, { wallets: [wallet('w')], entries: [entry('x', { description: 'Local', updatedAt: T2 })], goldHoldings: [] })
    at(NOW)

    const report = await importLedger(
      db,
      {
        wallets: [wallet('w')],
        entries: [entry('x', { description: 'File', updatedAt: T1 }), entry('y', { updatedAt: T1 })],
        goldHoldings: [],
      },
      'merge',
      clock,
    )

    const after = await rows(db)
    expect(after.entries.x).toMatchObject({ description: 'Local', updatedAt: T2, dirty: 0 })
    expect(after.entries.y).toMatchObject({ updatedAt: T1, dirty: 1 })
    expect(after.wallets.w.dirty).toBe(0)
    expect(report).toEqual({
      wallets: { added: 0, updated: 0, removed: 0 },
      entries: { added: 1, updated: 0, removed: 0 },
      goldHoldings: { added: 0, updated: 0, removed: 0 },
    })
    expect((await db.meta.get('sync'))?.replacedAt).toBeUndefined()
  })

  it('merge takes a newer edit or delete from the file and counts it', async () => {
    const { db, clock } = setup()
    await put(db, { wallets: [wallet('w')], entries: [entry('x'), entry('z')], goldHoldings: [] })

    const report = await importLedger(
      db,
      {
        wallets: [wallet('w')],
        entries: [entry('x', { description: 'Newer', updatedAt: T1 }), entry('z', { deleted: true, updatedAt: T1 })],
        goldHoldings: [],
      },
      'merge',
      clock,
    )

    expect(report.entries).toEqual({ added: 0, updated: 1, removed: 1 })
    const after = await rows(db)
    expect(after.entries.x).toMatchObject({ description: 'Newer', dirty: 1 })
    expect(after.entries.z).toMatchObject({ deleted: true, dirty: 1 })
  })

  it('(b) replace makes the ledger the file here and, after the next sync, in Drive', async () => {
    const { db, clock, at } = setup()
    const local: LedgerSnapshot = {
      wallets: [wallet('w')],
      entries: [entry('a'), entry('b', { description: 'Local B', updatedAt: T2 })],
      goldHoldings: [],
    }
    await put(db, local)
    // Drive also has D, which another device added after this one last synced.
    const drive = new FakeDrive()
    const folder = drive.addFile({ name: FOLDER_NAME, mimeType: FOLDER_MIME_TYPE, appProperties: { treasuryRole: 'folder' } })
    drive.addFile({
      name: LEDGER_FILE_NAME,
      parents: [folder.id],
      appProperties: { treasuryRole: 'ledger' },
      content: JSON.stringify(toLedgerDocument({ ...local, entries: [...local.entries, entry('d', { updatedAt: T1 })] }, T2)),
    })
    at(NOW)

    const report = await importLedger(
      db,
      { wallets: [wallet('w')], entries: [entry('b', { description: 'File B', updatedAt: T1 }), entry('c')], goldHoldings: [] },
      'replace',
      clock,
    )

    const after = await rows(db)
    expect(after.entries.a).toMatchObject({ deleted: true, updatedAt: NOW, dirty: 1 })
    expect(after.entries.b).toMatchObject({ description: 'File B', deleted: false, updatedAt: NOW, dirty: 1 })
    expect(after.entries.c).toMatchObject({ deleted: false, updatedAt: NOW, dirty: 1 })
    expect(after.wallets.w).toMatchObject({ updatedAt: NOW, dirty: 1 })
    expect(report.entries).toEqual({ added: 1, updated: 1, removed: 1 })
    expect((await db.meta.get('sync'))?.replacedAt).toBe(NOW)

    at(LATER)
    await runSync({ db, drive, accountId: 'p1', clock })

    const doc = drive.ledger()
    const state = Object.fromEntries(doc.entries.map((e) => [e.id, e.deleted ? 'deleted' : e.description]))
    expect(state).toEqual({ a: 'deleted', b: 'File B', c: 'c', d: 'deleted' })
    expect(doc.wallets).toMatchObject([{ id: 'w', deleted: false }])
    expect((await rows(db)).entries.d).toMatchObject({ deleted: true, updatedAt: NOW, dirty: 0 })
    expect(await new LedgerRepo(db).pendingCount()).toBe(0)
    expect((await db.meta.get('sync'))?.replacedAt).toBeUndefined()
  })

  it('a record changed after a replace, here or in Drive, survives the next sync', async () => {
    const { db, repo, clock, at } = setup()
    const drive = new FakeDrive()
    await put(db, { wallets: [wallet('w')], entries: [entry('a')], goldHoldings: [] })
    await runSync({ db, drive, accountId: 'p1', clock })
    at(NOW)
    await importLedger(db, { wallets: [wallet('w')], entries: [entry('b')], goldHoldings: [] }, 'replace', clock)
    // Afterwards: an edit on this device, a merge import and an entry another device added.
    at(LATER)
    await repo.addEntry({ walletId: 'w', kind: 'income', amount: 500, description: 'Typed later', tags: [] })
    await importLedger(db, { wallets: [wallet('w')], entries: [entry('merged', { updatedAt: T1 })], goldHoldings: [] }, 'merge', clock)
    const doc = drive.ledger()
    drive.bumpVersion(
      drive.filesWithRole('ledger')[0].id,
      JSON.stringify({ ...doc, entries: [...doc.entries, entry('elsewhere', { updatedAt: '2026-03-02T09:30:00.000Z' })] }),
    )

    await runSync({ db, drive, accountId: 'p1', clock })

    const live = drive
      .ledger()
      .entries.filter((e) => !e.deleted)
      .map((e) => e.description)
      .sort()
    expect(live).toEqual(['Typed later', 'b', 'elsewhere', 'merged'])
  })

  it('(c) a CSV merge puts its rows into the existing wallet of that name and currency', async () => {
    const { db, repo, clock, at } = setup()
    const personal = await repo.createWallet({ name: 'Personal IDR', currency: 'IDR' })
    await repo.updateWallet(personal.id, { archived: true })
    at(NOW)
    const csv = [
      'kind,amount,description,occurred_at,wallet_name,wallet_currency',
      'expense,1000,Kopi,2026-01-02T03:04:05Z,Personal IDR,IDR',
      'expense,5,Coffee,2026-01-02T03:04:05Z,Personal IDR,USD',
    ].join('\n')

    const report = await importLedger(db, parseLedgerCsv(csv, NOW), 'merge', clock, { format: 'csv' })

    const { wallets, entries } = await repo.snapshot()
    expect(wallets.map((w) => `${w.name} ${w.currency}`).sort()).toEqual(['Personal IDR IDR', 'Personal IDR USD'])
    expect(entries.find((e) => e.description === 'Kopi')?.walletId).toBe(personal.id)
    // A CSV can't say a wallet is archived, so the local wallet is left as it is.
    expect(wallets.find((w) => w.id === personal.id)).toMatchObject({ archived: true, updatedAt: T0 })
    expect(report).toEqual({
      wallets: { added: 1, updated: 0, removed: 0 },
      entries: { added: 2, updated: 0, removed: 0 },
      goldHoldings: { added: 0, updated: 0, removed: 0 },
    })
  })

  it('a CSV export merged back into its own ledger changes nothing', async () => {
    const { db, repo, clock, at } = setup()
    const personal = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
    const catering = await repo.createWallet({ name: 'Catering', currency: 'IDR' })
    await repo.addEntry({ walletId: personal.id, kind: 'expense', amount: 25_000, description: 'Kopi', tags: ['jajan'] })
    await repo.addTransfer({ fromWalletId: personal.id, toWalletId: catering.id, amount: 100_000, description: 'Modal', tags: [] })
    await repo.updateWallet(catering.id, { archived: true })
    const before = await repo.snapshot()
    at(NOW)

    const report = await importLedger(db, parseLedgerCsv(exportEntriesCsv(before), NOW), 'merge', clock, {
      format: 'csv',
    })

    expect(report).toEqual({
      wallets: { added: 0, updated: 0, removed: 0 },
      entries: { added: 0, updated: 0, removed: 0 },
      goldHoldings: { added: 0, updated: 0, removed: 0 },
    })
    expect(await repo.snapshot()).toEqual(before)
  })

  it('a CSV replace keeps the matching local wallet ids', async () => {
    const { db, repo, clock, at } = setup()
    const personal = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
    await repo.addEntry({ walletId: personal.id, kind: 'expense', amount: 25_000, description: 'Kopi', tags: [] })
    at(NOW)
    const csv = ['kind,amount,description,occurred_at,wallet_name,wallet_currency', 'income,1000,Gaji,2026-01-02,Personal,IDR'].join(
      '\n',
    )

    const report = await importLedger(db, parseLedgerCsv(csv, NOW), 'replace', clock, { format: 'csv' })

    const { wallets, entries } = await repo.snapshot()
    expect(wallets).toMatchObject([{ id: personal.id, deleted: false, updatedAt: NOW }])
    expect(entries.filter((e) => !e.deleted).map((e) => [e.description, e.walletId])).toEqual([['Gaji', personal.id]])
    expect(report).toEqual({
      wallets: { added: 0, updated: 0, removed: 0 },
      entries: { added: 1, updated: 0, removed: 1 },
      goldHoldings: { added: 0, updated: 0, removed: 0 },
    })
  })

  it('merges and replaces gold holdings for JSON imports', async () => {
    const { db, clock, at } = setup()
    const g1 = makeGoldHolding({ id: 'g1', note: 'Old', updatedAt: T0 })
    const g2 = makeGoldHolding({ id: 'g2', updatedAt: T0 })
    await put(db, { wallets: [wallet('w')], entries: [], goldHoldings: [g1, g2] })
    at(NOW)

    const g1Updated = { ...g1, note: 'Updated', updatedAt: T1 }
    const g3 = makeGoldHolding({ id: 'g3', updatedAt: T1 })
    const mergeReport = await importLedger(
      db,
      { wallets: [wallet('w')], entries: [], goldHoldings: [g1Updated, g3] },
      'merge',
      clock,
      { format: 'json' },
    )
    expect(mergeReport.goldHoldings).toEqual({ added: 1, updated: 1, removed: 0 })
    expect((await rows(db)).goldHoldings.g1).toMatchObject({ note: 'Updated', dirty: 1 })
    expect((await rows(db)).goldHoldings.g3).toMatchObject({ deleted: false, dirty: 1 })

    at(LATER)
    const replaceReport = await importLedger(
      db,
      { wallets: [wallet('w')], entries: [], goldHoldings: [g3] },
      'replace',
      clock,
      { format: 'json' },
    )
    expect(replaceReport.goldHoldings).toEqual({ added: 0, updated: 0, removed: 2 })
    const afterReplace = await rows(db)
    expect(afterReplace.goldHoldings.g1).toMatchObject({ deleted: true, updatedAt: LATER, dirty: 1 })
    expect(afterReplace.goldHoldings.g2).toMatchObject({ deleted: true, updatedAt: LATER, dirty: 1 })
    expect(afterReplace.goldHoldings.g3).toMatchObject({ deleted: false, updatedAt: LATER, dirty: 1 })
  })

  it('preserves existing local gold holdings on CSV Replace import and subsequent Drive sync', async () => {
    const { db, repo, clock, at } = setup()
    const drive = new FakeDrive()
    const personal = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
    await repo.addEntry({ walletId: personal.id, kind: 'expense', amount: 25_000, description: 'Kopi', tags: [] })
    const holding = await repo.addGoldHolding({ brand: 'antam', weightGrams: 5, buyPrice: 8_000_000_00 })
    await runSync({ db, drive, accountId: 'p1', clock })

    at(NOW)
    const csv = ['kind,amount,description,occurred_at,wallet_name,wallet_currency', 'income,1000,Gaji,2026-01-02,Personal,IDR'].join(
      '\n',
    )
    const report = await importLedger(db, parseLedgerCsv(csv, NOW), 'replace', clock, { format: 'csv' })

    expect(report.goldHoldings).toEqual({ added: 0, updated: 0, removed: 0 })
    expect(await db.goldHoldings.get(holding.id)).toMatchObject({ id: holding.id, deleted: false, updatedAt: T0 })

    at(LATER)
    await runSync({ db, drive, accountId: 'p1', clock })
    expect(drive.ledger().goldHoldings).toMatchObject([{ id: holding.id, deleted: false }])
    expect((await repo.snapshot()).goldHoldings.filter((h) => !h.deleted).map((h) => h.id)).toEqual([holding.id])
  })
})

describe('planImport', () => {
  it('counts what Replace removes without writing anything', () => {
    const local: LedgerSnapshot = {
      wallets: [wallet('w'), wallet('old'), wallet('gone', { deleted: true })],
      entries: [entry('a'), entry('b'), entry('c', { deleted: true })],
      goldHoldings: [],
    }

    const { report, writes } = planImport(local, { wallets: [wallet('w')], entries: [entry('b')], goldHoldings: [] }, 'replace', NOW)

    expect(report.wallets.removed).toBe(1)
    expect(report.entries.removed).toBe(1)
    // Old tombstones are stamped again too, so they still beat Drive.
    expect(writes.entries.find((e) => e.id === 'c')).toMatchObject({ deleted: true, updatedAt: NOW })
  })
})
