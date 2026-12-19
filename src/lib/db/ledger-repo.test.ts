import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ZodError } from 'zod'
import { walletBalances } from '#/lib/ledger/balance'
import type { EntryInput } from '#/lib/ledger/schema'
import { LedgerDb } from './ledger-db'
import {
  CurrencyLockedError,
  FuturePurchaseDateError,
  GoldWalletCurrencyError,
  LedgerRepo,
  NotFoundError,
  TransferCurrencyMismatchError,
  WalletArchivedError,
  WalletHasEntriesError,
} from './ledger-repo'

/** `2026-01-01T00:00:00.000Z`, then one second later on every call. */
function countingClock() {
  let calls = 0
  return () => new Date(Date.UTC(2026, 0, 1) + 1000 * calls++).toISOString()
}
const at = (seconds: number) => new Date(Date.UTC(2026, 0, 1) + 1000 * seconds).toISOString()

let db: LedgerDb
let repo: LedgerRepo

beforeEach(() => {
  db = new LedgerDb(`test-${crypto.randomUUID()}`)
  repo = new LedgerRepo(db, countingClock())
})

afterEach(async () => {
  await db.delete()
})

const wallet = (name = 'Personal', currency = 'IDR') => repo.createWallet({ name, currency })
const expense = (walletId: string, overrides: Partial<EntryInput> = {}) =>
  repo.addEntry({ walletId, kind: 'expense', amount: 1000, description: 'Lunch', tags: [], ...overrides })

/** What a successful sync leaves behind: every row clean. */
async function markAllClean() {
  await db.wallets.toCollection().modify({ dirty: 0 })
  await db.entries.toCollection().modify({ dirty: 0 })
  await db.goldHoldings.toCollection().modify({ dirty: 0 })
}

describe('wallets', () => {
  it('creates a wallet that is active, not deleted and dirty', async () => {
    const created = await repo.createWallet({ name: 'Catering', currency: 'IDR' })
    expect(await db.wallets.get(created.id)).toEqual({
      id: created.id,
      name: 'Catering',
      currency: 'IDR',
      archived: false,
      deleted: false,
      createdAt: at(0),
      updatedAt: at(0),
      dirty: 1,
    })
    expect(created).not.toHaveProperty('dirty')
  })

  it('starts with a zero balance', async () => {
    const w = await wallet()
    const { entries } = await repo.snapshot()
    expect(walletBalances(entries).get(w.id) ?? 0).toBe(0)
  })

  it('locks the currency while the wallet has entries', async () => {
    const w = await wallet()
    const entry = await expense(w.id)
    await expect(repo.updateWallet(w.id, { currency: 'USD' })).rejects.toBeInstanceOf(CurrencyLockedError)
    // Renaming and keeping the same currency are still fine.
    await repo.updateWallet(w.id, { name: 'Daily', currency: 'IDR' })
    expect((await db.wallets.get(w.id))?.name).toBe('Daily')

    await repo.deleteEntry(entry.id)
    await repo.updateWallet(w.id, { currency: 'USD' })
    expect((await db.wallets.get(w.id))?.currency).toBe('USD')
  })

  it('archives and unarchives without touching other fields', async () => {
    const w = await wallet()
    await markAllClean()
    await repo.updateWallet(w.id, { archived: true })
    expect(await db.wallets.get(w.id)).toMatchObject({ name: 'Personal', archived: true, updatedAt: at(1), dirty: 1 })
    await repo.updateWallet(w.id, { name: 'Old' })
    expect((await db.wallets.get(w.id))?.archived).toBe(true)
    await repo.updateWallet(w.id, { archived: false })
    expect((await db.wallets.get(w.id))?.archived).toBe(false)
  })

  it('rejects an invalid name or currency', async () => {
    const w = await wallet()
    await expect(repo.createWallet({ name: ' ', currency: 'IDR' })).rejects.toBeInstanceOf(ZodError)
    await expect(repo.updateWallet(w.id, { name: '' })).rejects.toBeInstanceOf(ZodError)
    await expect(repo.updateWallet(w.id, { currency: 'idr' })).rejects.toBeInstanceOf(ZodError)
    expect(await db.wallets.count()).toBe(1)
  })

  it('deletes only an empty wallet, as a tombstone', async () => {
    const busy = await wallet('Busy')
    await expense(busy.id)
    await expect(repo.deleteWallet(busy.id)).rejects.toBeInstanceOf(WalletHasEntriesError)
    expect((await db.wallets.get(busy.id))?.deleted).toBe(false)

    const empty = await wallet('Empty')
    await markAllClean()
    await repo.deleteWallet(empty.id)
    expect(await db.wallets.get(empty.id)).toMatchObject({ deleted: true, dirty: 1 })
    await expect(repo.deleteWallet(empty.id)).rejects.toBeInstanceOf(NotFoundError)
    await expect(repo.updateWallet(empty.id, { name: 'Back' })).rejects.toBeInstanceOf(NotFoundError)
  })
})

describe('entries', () => {
  it('normalizes tags and stamps occurredAt with the save moment', async () => {
    const w = await wallet()
    const entry = await expense(w.id, { tags: ['Food', ' food '] })
    const stored = await db.entries.get(entry.id)
    expect(stored).toEqual({
      id: entry.id,
      walletId: w.id,
      kind: 'expense',
      amount: 1000,
      description: 'Lunch',
      tags: ['food'],
      occurredAt: at(1),
      transferId: null,
      deleted: false,
      createdAt: at(1),
      updatedAt: at(1),
      dirty: 1,
    })
    expect(entry).not.toHaveProperty('dirty')
  })

  it('keeps an explicit occurredAt', async () => {
    const w = await wallet()
    const entry = await expense(w.id, { occurredAt: '2025-12-31T23:00:00.000Z' })
    expect(entry.occurredAt).toBe('2025-12-31T23:00:00.000Z')
    expect(entry.createdAt).toBe(at(1))
  })

  it('rejects an empty description, a zero amount and an unknown wallet', async () => {
    const w = await wallet()
    await expect(expense(w.id, { description: '' })).rejects.toBeInstanceOf(ZodError)
    await expect(expense(w.id, { amount: 0 })).rejects.toBeInstanceOf(ZodError)
    await expect(expense('nope')).rejects.toBeInstanceOf(NotFoundError)
    expect(await db.entries.count()).toBe(0)
  })

  it('updates only the patched fields', async () => {
    const a = await wallet('A')
    const b = await wallet('B', 'USD')
    const entry = await expense(a.id, { tags: ['food'] })
    await repo.updateEntry(entry.id, { amount: 2500, tags: ['#Snack'], walletId: b.id, description: undefined })
    expect(await db.entries.get(entry.id)).toMatchObject({
      walletId: b.id,
      amount: 2500,
      description: 'Lunch',
      tags: ['snack'],
      occurredAt: at(2),
      createdAt: at(2),
      updatedAt: at(3),
      dirty: 1,
    })
    await expect(repo.updateEntry(entry.id, { description: ' ' })).rejects.toBeInstanceOf(ZodError)
    await expect(repo.updateEntry(entry.id, { walletId: 'nope' })).rejects.toBeInstanceOf(NotFoundError)
  })

  it('deletes as a tombstone that undo restores', async () => {
    const w = await wallet()
    const entry = await expense(w.id)
    const { undo } = await repo.deleteEntry(entry.id)
    expect(await db.entries.get(entry.id)).toMatchObject({ deleted: true, updatedAt: at(2), dirty: 1 })
    await expect(repo.deleteEntry(entry.id)).rejects.toBeInstanceOf(NotFoundError)
    await expect(repo.updateEntry(entry.id, { amount: 5 })).rejects.toBeInstanceOf(NotFoundError)

    await markAllClean()
    await undo()
    expect(await db.entries.get(entry.id)).toMatchObject({ deleted: false, updatedAt: at(3), dirty: 1 })
  })

  it('refuses to undo into a wallet that was deleted meanwhile', async () => {
    const w = await wallet()
    const entry = await expense(w.id)
    const { undo } = await repo.deleteEntry(entry.id)
    await repo.deleteWallet(w.id)
    await expect(undo()).rejects.toBeInstanceOf(NotFoundError)
    expect((await db.entries.get(entry.id))?.deleted).toBe(true)
  })
})

describe('transfers', () => {
  async function setup() {
    const personal = await wallet('Personal')
    const catering = await wallet('Catering')
    const savings = await wallet('Savings')
    const usd = await wallet('USD Cash', 'USD')
    const pair = await repo.addTransfer({
      fromWalletId: personal.id,
      toWalletId: catering.id,
      amount: 20_000_000,
      description: 'Modal catering',
      tags: ['Modal'],
    })
    return { personal, catering, savings, usd, pair }
  }

  it('creates an expense and an income that share a transferId', async () => {
    const { personal, catering, pair } = await setup()
    const rows = await db.entries.where('transferId').equals(pair.transferId).toArray()
    expect(rows).toHaveLength(2)
    const shared = {
      amount: 20_000_000,
      description: 'Modal catering',
      tags: ['modal'],
      occurredAt: at(4),
      transferId: pair.transferId,
      deleted: false,
      createdAt: at(4),
      updatedAt: at(4),
      dirty: 1,
    }
    expect(await db.entries.get(pair.expense.id)).toMatchObject({ walletId: personal.id, kind: 'expense', ...shared })
    expect(await db.entries.get(pair.income.id)).toMatchObject({ walletId: catering.id, kind: 'income', ...shared })

    const balances = walletBalances((await repo.snapshot()).entries)
    expect(balances.get(personal.id)).toBe(-20_000_000)
    expect(balances.get(catering.id)).toBe(20_000_000)
  })

  it('needs two different, active wallets with the same currency', async () => {
    const { personal, catering, usd } = await setup()
    const base = { amount: 100, description: 'Move', tags: [] }
    await expect(
      repo.addTransfer({ ...base, fromWalletId: personal.id, toWalletId: usd.id }),
    ).rejects.toBeInstanceOf(TransferCurrencyMismatchError)
    await expect(
      repo.addTransfer({ ...base, fromWalletId: personal.id, toWalletId: personal.id }),
    ).rejects.toBeInstanceOf(ZodError)
    await expect(repo.addTransfer({ ...base, fromWalletId: personal.id, toWalletId: 'nope' })).rejects.toBeInstanceOf(
      NotFoundError,
    )
    await repo.updateWallet(catering.id, { archived: true })
    await expect(
      repo.addTransfer({ ...base, fromWalletId: personal.id, toWalletId: catering.id }),
    ).rejects.toBeInstanceOf(WalletArchivedError)
    expect(await db.entries.count()).toBe(2)
  })

  it('edits both halves together from either half', async () => {
    const { personal, savings, pair } = await setup()
    await repo.updateEntry(pair.expense.id, { amount: 500 })
    const after = await db.entries.bulkGet([pair.expense.id, pair.income.id])
    expect(after.map((e) => e?.amount)).toEqual([500, 500])
    expect(after.map((e) => e?.updatedAt)).toEqual([at(5), at(5)])

    // walletId on the income half moves the destination; the source stays.
    await repo.updateEntry(pair.income.id, { walletId: savings.id, tags: ['Top up'] })
    expect(await db.entries.get(pair.expense.id)).toMatchObject({ walletId: personal.id, tags: ['top up'] })
    expect(await db.entries.get(pair.income.id)).toMatchObject({ walletId: savings.id, tags: ['top up'] })
  })

  it('keeps transfer edits within the same rules as new transfers', async () => {
    const { personal, catering, usd, pair } = await setup()
    await expect(repo.updateTransfer(pair.transferId, { toWalletId: usd.id })).rejects.toBeInstanceOf(
      TransferCurrencyMismatchError,
    )
    await expect(repo.updateTransfer(pair.transferId, { toWalletId: personal.id })).rejects.toBeInstanceOf(ZodError)
    await expect(repo.updateEntry(pair.income.id, { kind: 'expense' })).rejects.toThrow('cannot change its kind')
    await expect(repo.updateTransfer('nope', { amount: 1 })).rejects.toBeInstanceOf(NotFoundError)

    // A wallet archived after the transfer keeps it editable.
    await repo.updateWallet(catering.id, { archived: true })
    await repo.updateTransfer(pair.transferId, { description: 'Modal awal' })
    expect((await db.entries.get(pair.income.id))?.description).toBe('Modal awal')
  })

  it('deletes and restores both halves together', async () => {
    const { pair } = await setup()
    const { undo } = await repo.deleteEntry(pair.income.id)
    const deleted = await db.entries.bulkGet([pair.expense.id, pair.income.id])
    expect(deleted.map((e) => e?.deleted)).toEqual([true, true])
    expect(deleted.map((e) => e?.updatedAt)).toEqual([at(5), at(5)])

    await undo()
    const restored = await db.entries.bulkGet([pair.expense.id, pair.income.id])
    expect(restored.map((e) => e?.deleted)).toEqual([false, false])
    expect(restored.map((e) => e?.updatedAt)).toEqual([at(6), at(6)])
  })
})

describe('tags', () => {
  async function setup() {
    const w = await wallet()
    const onlyA = await expense(w.id, { tags: ['a'] })
    const both = await expense(w.id, { tags: ['a', 'b'] })
    const onlyB = await expense(w.id, { tags: ['b'] })
    const gone = await expense(w.id, { tags: ['a'] })
    await repo.deleteEntry(gone.id)
    await markAllClean()
    return { onlyA, both, onlyB, gone }
  }

  it('renames a tag and merges it into an existing one', async () => {
    const { onlyA, both, onlyB, gone } = await setup()
    expect(await repo.renameTag('a', 'B')).toBe(2)
    const rows = await db.entries.bulkGet([onlyA.id, both.id, onlyB.id])
    expect(rows.map((e) => e?.tags)).toEqual([['b'], ['b'], ['b']])
    expect(rows.map((e) => e?.dirty)).toEqual([1, 1, 0])
    expect(rows.map((e) => e?.updatedAt)).toEqual([at(6), at(6), at(3)])
    // Tombstones keep their tags.
    expect((await db.entries.get(gone.id))?.tags).toEqual(['a'])
  })

  it('treats a rename to the same tag as no change and rejects an empty target', async () => {
    await setup()
    expect(await repo.renameTag('a', ' #A ')).toBe(0)
    await expect(repo.renameTag('a', '  ')).rejects.toBeInstanceOf(ZodError)
    expect(await repo.pendingCount()).toBe(0)
  })

  it('deletes a tag from every entry', async () => {
    const { onlyA, both, onlyB } = await setup()
    expect(await repo.deleteTag('b')).toBe(2)
    const rows = await db.entries.bulkGet([onlyA.id, both.id, onlyB.id])
    expect(rows.map((e) => e?.tags)).toEqual([['a'], ['a'], []])
    expect(rows.map((e) => e?.dirty)).toEqual([0, 1, 1])
  })
})

describe('sync helpers', () => {
  it('snapshots every row, tombstones included, without dirty', async () => {
    const w = await wallet()
    const kept = await expense(w.id)
    const gone = await expense(w.id)
    await repo.deleteEntry(gone.id)
    const empty = await wallet('Empty')
    await repo.deleteWallet(empty.id)

    const snapshot = await repo.snapshot()
    expect(snapshot.wallets.map((x) => [x.id, x.deleted])).toEqual(
      expect.arrayContaining([
        [w.id, false],
        [empty.id, true],
      ]),
    )
    expect(snapshot.entries.map((x) => [x.id, x.deleted])).toEqual(
      expect.arrayContaining([
        [kept.id, false],
        [gone.id, true],
      ]),
    )
    for (const row of [...snapshot.wallets, ...snapshot.entries]) expect(row).not.toHaveProperty('dirty')
  })

  it('counts dirty wallets, entries, and gold holdings', async () => {
    const a = await wallet('A')
    await wallet('B')
    await expense(a.id)
    await expense(a.id)
    const third = await expense(a.id)
    await repo.addGoldHolding({ brand: 'antam', weightGrams: 5, buyPrice: 7_500_000_00 })
    expect(await repo.pendingCount()).toBe(6)

    await markAllClean()
    expect(await repo.pendingCount()).toBe(0)
    await repo.updateEntry(third.id, { amount: 7 })
    expect(await repo.pendingCount()).toBe(1)
  })
})

describe('Dexie v1 to v2 upgrade', () => {
  it('upgrades an existing v1 database without losing wallets or entries', async () => {
    const name = `test-upgrade-${crypto.randomUUID()}`
    const v1 = new Dexie(name)
    v1.version(1).stores({
      wallets: 'id, dirty, updatedAt',
      entries: 'id, walletId, occurredAt, transferId, *tags, dirty, updatedAt, [walletId+occurredAt]',
      meta: 'key',
    })
    await v1.open()
    await v1.table('wallets').add({
      id: 'w1',
      name: 'Personal',
      currency: 'IDR',
      archived: false,
      deleted: false,
      createdAt: at(0),
      updatedAt: at(0),
      dirty: 0,
    })
    await v1.table('entries').add({
      id: 'e1',
      walletId: 'w1',
      kind: 'expense',
      amount: 50_000,
      description: 'Coffee',
      tags: ['food'],
      occurredAt: at(0),
      transferId: null,
      deleted: false,
      createdAt: at(0),
      updatedAt: at(0),
      dirty: 0,
    })
    v1.close()

    const upgraded = new LedgerDb(name)
    try {
      const upgradedRepo = new LedgerRepo(upgraded, countingClock())
      const before = await upgradedRepo.snapshot()
      expect(before.wallets.map((w) => w.id)).toEqual(['w1'])
      expect(before.entries.map((e) => e.id)).toEqual(['e1'])
      expect(before.goldHoldings).toEqual([])

      const holding = await upgradedRepo.addGoldHolding({ brand: 'antam', weightGrams: 1, buyPrice: 1_700_000_00 })
      expect((await upgradedRepo.snapshot()).goldHoldings.map((h) => h.id)).toEqual([holding.id])
    } finally {
      await upgraded.delete()
    }
  })
})

describe('gold holdings', () => {
  it('adds a standalone holding with linkedEntryId null and dirty 1', async () => {
    const holding = await repo.addGoldHolding({
      brand: 'antam',
      weightGrams: 5,
      buyPrice: 8_000_000_00,
      note: '  Antam Boutique  ',
    })
    expect(await db.goldHoldings.get(holding.id)).toEqual({
      id: holding.id,
      brand: 'antam',
      weightGrams: 5,
      buyPrice: 8_000_000_00,
      purchasedAt: at(0),
      note: 'Antam Boutique',
      linkedEntryId: null,
      deleted: false,
      createdAt: at(0),
      updatedAt: at(0),
      dirty: 1,
    })
    expect(holding).not.toHaveProperty('dirty')
    expect(await db.entries.count()).toBe(0)
  })

  it('adds a holding linked to an active IDR wallet atomically with a matching expense', async () => {
    const idr = await wallet('Personal', 'IDR')
    const holding = await repo.addGoldHolding({
      brand: 'antam',
      weightGrams: 5,
      buyPrice: 8_250_000_00,
      purchasedAt: '2025-12-20T09:30:00.000Z',
      walletId: idr.id,
    })

    expect(holding.linkedEntryId).toBeTruthy()
    const linked = await db.entries.get(holding.linkedEntryId!)
    expect(linked).toEqual({
      id: holding.linkedEntryId,
      walletId: idr.id,
      kind: 'expense',
      amount: 8_250_000_00,
      description: 'Gold purchase: Antam 5g',
      tags: ['gold'],
      occurredAt: '2025-12-20T09:30:00.000Z',
      transferId: null,
      deleted: false,
      createdAt: at(1),
      updatedAt: at(1),
      dirty: 1,
    })
    expect(holding.updatedAt).toBe(at(1))
  })

  it('rejects non-IDR, archived, and missing wallets as well as future timestamps', async () => {
    const idr = await wallet('Personal', 'IDR')
    const usd = await wallet('USD Cash', 'USD')
    await repo.updateWallet(idr.id, { archived: true })

    await expect(
      repo.addGoldHolding({ brand: 'ubs', weightGrams: 1, buyPrice: 1_700_000_00, walletId: usd.id }),
    ).rejects.toBeInstanceOf(GoldWalletCurrencyError)
    await expect(
      repo.addGoldHolding({ brand: 'ubs', weightGrams: 1, buyPrice: 1_700_000_00, walletId: idr.id }),
    ).rejects.toBeInstanceOf(WalletArchivedError)
    await expect(
      repo.addGoldHolding({ brand: 'ubs', weightGrams: 1, buyPrice: 1_700_000_00, walletId: 'missing' }),
    ).rejects.toBeInstanceOf(NotFoundError)
    await expect(
      repo.addGoldHolding({
        brand: 'antam',
        weightGrams: 1,
        buyPrice: 1_700_000_00,
        purchasedAt: '2026-01-01T00:05:00.000Z',
      }),
    ).rejects.toBeInstanceOf(FuturePurchaseDateError)

    expect(await db.goldHoldings.count()).toBe(0)
    expect(await db.entries.count()).toBe(0)
  })

  it('syncs edits across holding and linked expense, supports moving wallets, linking, and unlinking', async () => {
    const a = await wallet('A', 'IDR')
    const b = await wallet('B', 'IDR')
    const usd = await wallet('USD', 'USD')
    const holding = await repo.addGoldHolding({
      brand: 'antam',
      weightGrams: 2,
      buyPrice: 3_200_000_00,
      walletId: a.id,
      linkedDescription: 'Beli emas Antam 2g',
    })

    // Edit buyPrice, purchasedAt, description, and move to wallet B
    await repo.updateGoldHolding(holding.id, {
      buyPrice: 3_400_000_00,
      purchasedAt: '2025-12-30T10:00:00.000Z',
      walletId: b.id,
      linkedDescription: 'Updated gold purchase',
    })
    const updatedHolding = await db.goldHoldings.get(holding.id)
    const updatedEntry = await db.entries.get(holding.linkedEntryId!)
    expect(updatedHolding).toMatchObject({
      buyPrice: 3_400_000_00,
      purchasedAt: '2025-12-30T10:00:00.000Z',
      linkedEntryId: holding.linkedEntryId,
    })
    expect(updatedEntry).toMatchObject({
      walletId: b.id,
      amount: 3_400_000_00,
      occurredAt: '2025-12-30T10:00:00.000Z',
      description: 'Updated gold purchase',
      updatedAt: updatedHolding?.updatedAt,
      dirty: 1,
    })

    // Moving to USD fails
    await expect(repo.updateGoldHolding(holding.id, { walletId: usd.id })).rejects.toBeInstanceOf(GoldWalletCurrencyError)

    // Unlink: holding.linkedEntryId becomes null, entry remains live in wallet B
    await repo.updateGoldHolding(holding.id, { walletId: null })
    expect((await db.goldHoldings.get(holding.id))?.linkedEntryId).toBeNull()
    expect((await db.entries.get(holding.linkedEntryId!))?.deleted).toBe(false)

    // Re-link standalone holding to wallet A creates a fresh expense
    await repo.updateGoldHolding(holding.id, { walletId: a.id })
    const relinked = await db.goldHoldings.get(holding.id)
    expect(relinked?.linkedEntryId).toBeTruthy()
    expect(relinked?.linkedEntryId).not.toBe(holding.linkedEntryId)
    expect(await db.entries.get(relinked!.linkedEntryId!)).toMatchObject({
      walletId: a.id,
      amount: 3_400_000_00,
      tags: ['gold'],
      deleted: false,
    })
  })

  it('tombstones holding and linked expense together and restores both on undo', async () => {
    const idr = await wallet('Personal', 'IDR')
    const holding = await repo.addGoldHolding({
      brand: 'ubs',
      weightGrams: 10,
      buyPrice: 16_000_000_00,
      walletId: idr.id,
    })
    const entryId = holding.linkedEntryId!

    const { undo } = await repo.deleteGoldHolding(holding.id)
    const deletedHolding = await db.goldHoldings.get(holding.id)
    const deletedEntry = await db.entries.get(entryId)
    expect(deletedHolding).toMatchObject({ deleted: true, dirty: 1 })
    expect(deletedEntry).toMatchObject({ deleted: true, updatedAt: deletedHolding?.updatedAt, dirty: 1 })
    await expect(repo.deleteGoldHolding(holding.id)).rejects.toBeInstanceOf(NotFoundError)

    await markAllClean()
    await undo()
    const restoredHolding = await db.goldHoldings.get(holding.id)
    const restoredEntry = await db.entries.get(entryId)
    expect(restoredHolding).toMatchObject({ deleted: false, linkedEntryId: entryId, dirty: 1 })
    expect(restoredEntry).toMatchObject({ deleted: false, updatedAt: restoredHolding?.updatedAt, dirty: 1 })
  })

  it('restores the holding unlinked on undo if its wallet was deleted or changed from IDR', async () => {
    const idr = await wallet('Personal', 'IDR')
    const holding = await repo.addGoldHolding({
      brand: 'antam',
      weightGrams: 1,
      buyPrice: 1_700_000_00,
      walletId: idr.id,
    })
    const entryId = holding.linkedEntryId!

    const { undo } = await repo.deleteGoldHolding(holding.id)
    await repo.updateWallet(idr.id, { currency: 'USD' })

    await undo()
    expect(await db.goldHoldings.get(holding.id)).toMatchObject({ deleted: false, linkedEntryId: null, dirty: 1 })
    expect((await db.entries.get(entryId))?.deleted).toBe(true)
  })

  it('unlinks a holding cleanly when its linked expense is deleted from the wallet', async () => {
    const idr = await wallet('Personal', 'IDR')
    const holding = await repo.addGoldHolding({
      brand: 'antam',
      weightGrams: 5,
      buyPrice: 8_000_000_00,
      walletId: idr.id,
    })
    const entryId = holding.linkedEntryId!
    await markAllClean()

    await repo.deleteEntry(entryId)

    const entryRow = await db.entries.get(entryId)
    const holdingRow = await db.goldHoldings.get(holding.id)
    expect(entryRow).toMatchObject({ deleted: true, dirty: 1 })
    expect(holdingRow).toMatchObject({
      deleted: false,
      linkedEntryId: null,
      updatedAt: entryRow?.updatedAt,
      dirty: 1,
    })
  })

  it('includes gold holdings in snapshot without dirty flag', async () => {
    const kept = await repo.addGoldHolding({ brand: 'antam', weightGrams: 1, buyPrice: 1_700_000_00 })
    const gone = await repo.addGoldHolding({ brand: 'ubs', weightGrams: 2, buyPrice: 3_300_000_00 })
    await repo.deleteGoldHolding(gone.id)

    const snapshot = await repo.snapshot()
    expect(snapshot.goldHoldings.map((h) => [h.id, h.deleted])).toEqual(
      expect.arrayContaining([
        [kept.id, false],
        [gone.id, true],
      ]),
    )
    for (const row of snapshot.goldHoldings) expect(row).not.toHaveProperty('dirty')
  })
})
