import { describe, expect, it, onTestFinished } from 'vitest'
import { LedgerDb } from '#/lib/db/ledger-db'
import { LedgerRepo } from '#/lib/db/ledger-repo'
import { toLedgerDocument } from '#/lib/ledger/document'
import type { LedgerSnapshot } from '#/lib/ledger/types'
import { BackupFormatError } from './errors'
import { exportLedgerJson, parseLedgerJson } from './json-backup'

const T0 = '2026-03-01T10:00:00.000Z'
const SAVED = '2026-12-12T08:00:00.000Z'

function openRepo() {
  const db = new LedgerDb(`test-${crypto.randomUUID()}`)
  onTestFinished(() => db.delete())
  return new LedgerRepo(db, () => T0)
}

/** Wallets (one archived) and entries (one tombstone, one transfer pair). */
async function seed(repo: LedgerRepo) {
  const personal = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
  const catering = await repo.createWallet({ name: 'Catering', currency: 'IDR' })
  const old = await repo.createWallet({ name: 'Old', currency: 'USD' })
  await repo.updateWallet(old.id, { archived: true })
  await repo.addEntry({ walletId: personal.id, kind: 'expense', amount: 25_000, description: 'Kopi', tags: ['jajan'] })
  const gone = await repo.addEntry({ walletId: catering.id, kind: 'income', amount: 1_250_000_50, description: 'Pesanan', tags: [] })
  await repo.deleteEntry(gone.id)
  await repo.addTransfer({ fromWalletId: personal.id, toWalletId: catering.id, amount: 100_000, description: 'Modal', tags: [] })
}

function sorted(s: LedgerSnapshot): LedgerSnapshot {
  const doc = toLedgerDocument(s, SAVED)
  return { wallets: doc.wallets, entries: doc.entries, goldHoldings: doc.goldHoldings }
}

function issuesOf(run: () => unknown) {
  try {
    run()
  } catch (e) {
    if (e instanceof BackupFormatError) return e.issues
    throw e
  }
  throw new Error('Expected a BackupFormatError')
}

describe('JSON backup', () => {
  it('(a) round-trips the whole ledger: archived wallets, tombstones and transfer pairs included', async () => {
    const repo = openRepo()
    await seed(repo)
    const snapshot = await repo.snapshot()

    const doc = parseLedgerJson(exportLedgerJson(snapshot, SAVED))

    expect(doc).toMatchObject({ format: 'treasury-ledger', schemaVersion: 2, savedAt: SAVED })
    expect({ wallets: doc.wallets, entries: doc.entries, goldHoldings: doc.goldHoldings }).toEqual(sorted(snapshot))
    expect(doc.wallets.some((w) => w.archived)).toBe(true)
    expect(doc.entries.some((e) => e.deleted)).toBe(true)
    expect(doc.entries.filter((e) => e.transferId !== null)).toHaveLength(2)
  })

  it('writes the Drive copy’s document, indented', async () => {
    const repo = openRepo()
    await seed(repo)
    const snapshot = await repo.snapshot()

    const text = exportLedgerJson(snapshot, SAVED)

    expect(JSON.parse(text)).toEqual(toLedgerDocument(snapshot, SAVED))
    expect(text).toContain('\n  "format": "treasury-ledger"')
  })

  it('(b) rejects text that is not JSON', () => {
    expect(() => parseLedgerJson('{')).toThrow(BackupFormatError)
    expect(() => parseLedgerJson('{')).toThrow('Not valid JSON')
  })

  it('(c) rejects another format or schema version', () => {
    const doc = JSON.parse(exportLedgerJson({ wallets: [], entries: [], goldHoldings: [] }, SAVED))

    expect(issuesOf(() => parseLedgerJson(JSON.stringify({ ...doc, format: 'other' })))).toMatchObject([
      { code: 'notTreasury' },
    ])
    expect(issuesOf(() => parseLedgerJson(JSON.stringify({ ...doc, schemaVersion: 3 })))).toMatchObject([
      { code: 'unsupportedVersion', args: ['3'] },
    ])
    expect(issuesOf(() => parseLedgerJson('[]'))).toMatchObject([{ code: 'notTreasury' }])
  })

  it('(d) names the path of a schema problem', async () => {
    const repo = openRepo()
    await seed(repo)
    const doc = JSON.parse(exportLedgerJson(await repo.snapshot(), SAVED))
    doc.entries[0].amount = 0

    const issues = issuesOf(() => parseLedgerJson(JSON.stringify(doc)))

    expect(issues).toHaveLength(1)
    expect(issues[0].path).toBe('entries[0].amount')
    expect(issues[0].message).toMatch(/^entries\[0\]\.amount: Invalid value: /)
  })

  it('applies the integrity rules after the schema', async () => {
    const repo = openRepo()
    await seed(repo)
    const doc = JSON.parse(exportLedgerJson(await repo.snapshot(), SAVED))
    doc.entries[0].walletId = 'missing'

    expect(issuesOf(() => parseLedgerJson(JSON.stringify(doc)))).toMatchObject([
      { code: 'unknownWallet', path: 'entries[0]' },
    ])
  })

  it('reads a file that starts with a byte order mark', () => {
    const text = `﻿${exportLedgerJson({ wallets: [], entries: [], goldHoldings: [] }, SAVED)}`

    expect(parseLedgerJson(text)).toMatchObject({ wallets: [], entries: [], goldHoldings: [] })
  })

  it('reads a schemaVersion 1 backup and normalizes goldHoldings to []', async () => {
    const repo = openRepo()
    await seed(repo)
    const snapshot = await repo.snapshot()
    const v1 = JSON.stringify({
      format: 'treasury-ledger',
      schemaVersion: 1,
      savedAt: SAVED,
      wallets: snapshot.wallets,
      entries: snapshot.entries,
    })

    const doc = parseLedgerJson(v1)
    expect(doc.schemaVersion).toBe(2)
    expect(doc.goldHoldings).toEqual([])
    expect(doc.wallets).toHaveLength(snapshot.wallets.length)
  })

  it('round-trips v2 backups with standalone, linked, and tombstoned gold holdings', async () => {
    const repo = openRepo()
    const personal = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
    await repo.addGoldHolding({ brand: 'antam', weightGrams: 5, buyPrice: 8_000_000_00, walletId: personal.id })
    await repo.addGoldHolding({ brand: 'ubs', weightGrams: 1, buyPrice: 1_650_000_00, note: 'Cert 123' })
    const gone = await repo.addGoldHolding({ brand: 'antam', weightGrams: 0.5, buyPrice: 850_000_00 })
    await repo.deleteGoldHolding(gone.id)
    const snapshot = await repo.snapshot()

    const doc = parseLedgerJson(exportLedgerJson(snapshot, SAVED))
    expect(doc.schemaVersion).toBe(2)
    expect(doc.goldHoldings).toEqual(sorted(snapshot).goldHoldings)
    expect(doc.goldHoldings.some((h) => h.linkedEntryId !== null)).toBe(true)
    expect(doc.goldHoldings.some((h) => h.deleted)).toBe(true)
  })

  it('rejects a v2 backup with a broken gold linkedEntryId', async () => {
    const repo = openRepo()
    const personal = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
    await repo.addGoldHolding({ brand: 'antam', weightGrams: 1, buyPrice: 1_700_000_00, walletId: personal.id })
    const doc = JSON.parse(exportLedgerJson(await repo.snapshot(), SAVED))
    doc.goldHoldings[0].linkedEntryId = 'missing-entry'

    expect(issuesOf(() => parseLedgerJson(JSON.stringify(doc)))).toMatchObject([
      { code: 'unknownGoldLinkedEntry', path: 'goldHoldings[0]' },
    ])
  })
})
