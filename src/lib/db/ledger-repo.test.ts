import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ZodError } from 'zod'
import { walletBalances } from '#/lib/ledger/balance'
import type { EntryInput } from '#/lib/ledger/schema'
import { LedgerDb } from './ledger-db'
import {
  CurrencyLockedError,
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

  it('counts dirty wallets and entries', async () => {
    const a = await wallet('A')
    await wallet('B')
    await expense(a.id)
    await expense(a.id)
    const third = await expense(a.id)
    expect(await repo.pendingCount()).toBe(5)

    await markAllClean()
    expect(await repo.pendingCount()).toBe(0)
    await repo.updateEntry(third.id, { amount: 7 })
    expect(await repo.pendingCount()).toBe(1)
  })
})
