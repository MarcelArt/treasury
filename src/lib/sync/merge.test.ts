import { describe, expect, it } from 'vitest'
import { makeEntry, makeGoldHolding, makeWallet } from '#/test/factories'
import { EMPTY_SNAPSHOT } from '#/lib/ledger/document'
import { expireBefore, mergeLedgers } from './merge'

const T1 = '2026-03-01T10:00:00.000Z'
const T2 = '2026-03-01T11:00:00.000Z'

describe('mergeLedgers', () => {
  it('uploads a record only the local copy has', () => {
    const w = makeWallet()
    const e = makeEntry({ walletId: w.id })
    const r = mergeLedgers({ wallets: [w], entries: [e], goldHoldings: [] }, EMPTY_SNAPSHOT)

    expect(r.merged).toEqual({ wallets: [w], entries: [e], goldHoldings: [] })
    expect(r.applyLocally).toEqual(EMPTY_SNAPSHOT)
    expect(r.needsUpload).toBe(true)
  })

  it('applies a record only the remote has, without uploading', () => {
    const w = makeWallet()
    const e = makeEntry({ walletId: w.id })
    const r = mergeLedgers(EMPTY_SNAPSHOT, { wallets: [w], entries: [e], goldHoldings: [] })

    expect(r.merged).toEqual({ wallets: [w], entries: [e], goldHoldings: [] })
    expect(r.applyLocally).toEqual({ wallets: [w], entries: [e], goldHoldings: [] })
    expect(r.needsUpload).toBe(false)
  })

  it('keeps the newer local wallet and entry and uploads them', () => {
    const w = makeWallet({ name: 'Old', updatedAt: T1 })
    const e = makeEntry({ description: 'Old', updatedAt: T1 })
    const newerW = { ...w, name: 'New', updatedAt: T2 }
    const newerE = { ...e, description: 'New', updatedAt: T2 }
    const r = mergeLedgers(
      { wallets: [newerW], entries: [newerE], goldHoldings: [] },
      { wallets: [w], entries: [e], goldHoldings: [] },
    )

    expect(r.merged).toEqual({ wallets: [newerW], entries: [newerE], goldHoldings: [] })
    expect(r.applyLocally).toEqual(EMPTY_SNAPSHOT)
    expect(r.needsUpload).toBe(true)
  })

  it('takes the newer remote wallet and entry and applies them locally', () => {
    const w = makeWallet({ name: 'Old', updatedAt: T1 })
    const e = makeEntry({ description: 'Old', updatedAt: T1 })
    const newerW = { ...w, name: 'New', updatedAt: T2 }
    const newerE = { ...e, description: 'New', updatedAt: T2 }
    const r = mergeLedgers(
      { wallets: [w], entries: [e], goldHoldings: [] },
      { wallets: [newerW], entries: [newerE], goldHoldings: [] },
    )

    expect(r.merged).toEqual({ wallets: [newerW], entries: [newerE], goldHoldings: [] })
    expect(r.applyLocally).toEqual({ wallets: [newerW], entries: [newerE], goldHoldings: [] })
    expect(r.needsUpload).toBe(false)
  })

  it('lets the remote win equal timestamps with different content', () => {
    const w = makeWallet({ name: 'Mine', updatedAt: T1 })
    const e = makeEntry({ description: 'Mine', updatedAt: T1 })
    const theirsW = { ...w, name: 'Theirs' }
    const theirsE = { ...e, description: 'Theirs' }
    const r = mergeLedgers(
      { wallets: [w], entries: [e], goldHoldings: [] },
      { wallets: [theirsW], entries: [theirsE], goldHoldings: [] },
    )

    expect(r.merged).toEqual({ wallets: [theirsW], entries: [theirsE], goldHoldings: [] })
    expect(r.applyLocally).toEqual({ wallets: [theirsW], entries: [theirsE], goldHoldings: [] })
    expect(r.needsUpload).toBe(false)
  })

  it('does nothing for identical records, whatever their key order', () => {
    const w = makeWallet({ updatedAt: T1 })
    const e = makeEntry({ updatedAt: T1, tags: ['kopi'] })
    const reordered = Object.fromEntries(Object.entries(e).reverse()) as typeof e
    const r = mergeLedgers(
      { wallets: [w], entries: [e], goldHoldings: [] },
      { wallets: [{ ...w }], entries: [reordered], goldHoldings: [] },
    )

    expect(r.applyLocally).toEqual(EMPTY_SNAPSHOT)
    expect(r.needsUpload).toBe(false)
    expect(r.merged.entries).toHaveLength(1)
  })

  it('lets a newer tombstone beat an older edit, on either side', () => {
    const edited = makeEntry({ description: 'Edited', updatedAt: T1 })
    const deleted = { ...edited, deleted: true, updatedAt: T2 }
    const deletedWallet = makeWallet({ deleted: true, updatedAt: T2 })
    const editedWallet = { ...deletedWallet, name: 'Renamed', deleted: false, updatedAt: T1 }

    const remoteDelete = mergeLedgers(
      { wallets: [], entries: [edited], goldHoldings: [] },
      { wallets: [], entries: [deleted], goldHoldings: [] },
    )
    expect(remoteDelete.merged.entries).toEqual([deleted])
    expect(remoteDelete.applyLocally.entries).toEqual([deleted])

    const localDelete = mergeLedgers(
      { wallets: [deletedWallet], entries: [], goldHoldings: [] },
      { wallets: [editedWallet], entries: [], goldHoldings: [] },
    )
    expect(localDelete.merged.wallets).toEqual([deletedWallet])
    expect(localDelete.needsUpload).toBe(true)
  })

  it('merges a mix of records from both sides', () => {
    const shared = makeEntry({ updatedAt: T1 })
    const mine = makeEntry()
    const theirs = makeEntry()
    const r = mergeLedgers(
      { wallets: [], entries: [shared, mine], goldHoldings: [] },
      { wallets: [], entries: [theirs, shared], goldHoldings: [] },
    )

    expect(r.merged.entries.map((e) => e.id).sort()).toEqual([shared.id, mine.id, theirs.id].sort())
    expect(r.applyLocally.entries).toEqual([theirs])
    expect(r.needsUpload).toBe(true)
  })

  it('merges goldHoldings record-by-record alongside wallets and entries', () => {
    const mine = makeGoldHolding({ id: 'g-mine', updatedAt: T1 })
    const theirs = makeGoldHolding({ id: 'g-theirs', updatedAt: T1 })
    const editedLocal = makeGoldHolding({ id: 'g-edit', note: 'Old', updatedAt: T1 })
    const editedRemote = { ...editedLocal, note: 'New', updatedAt: T2 }
    const deletedLocal = makeGoldHolding({ id: 'g-del', deleted: true, updatedAt: T2 })
    const olderRemote = { ...deletedLocal, deleted: false, updatedAt: T1 }

    const r = mergeLedgers(
      { wallets: [], entries: [], goldHoldings: [mine, editedLocal, deletedLocal] },
      { wallets: [], entries: [], goldHoldings: [theirs, editedRemote, olderRemote] },
    )

    expect(r.merged.goldHoldings.map((h) => [h.id, h.note, h.deleted])).toEqual(
      expect.arrayContaining([
        ['g-mine', '', false],
        ['g-theirs', '', false],
        ['g-edit', 'New', false],
        ['g-del', '', true],
      ]),
    )
    expect(r.applyLocally.goldHoldings.map((h) => h.id).sort()).toEqual(['g-edit', 'g-theirs'])
    expect(r.needsUpload).toBe(true)
  })
})

describe('expireBefore', () => {
  it('tombstones live goldHoldings older than replacedAt unless excluded', () => {
    const oldHolding = makeGoldHolding({ id: 'g-old', updatedAt: T1 })
    const freshHolding = makeGoldHolding({ id: 'g-new', updatedAt: T2 })

    const expiredAll = expireBefore(
      { wallets: [], entries: [], goldHoldings: [oldHolding, freshHolding] },
      EMPTY_SNAPSHOT,
      T2,
    )
    expect(expiredAll.goldHoldings).toEqual([{ ...oldHolding, deleted: true, updatedAt: T2 }])

    const excluded = expireBefore(
      { wallets: [], entries: [], goldHoldings: [oldHolding, freshHolding] },
      EMPTY_SNAPSHOT,
      T2,
      { includeGoldHoldings: false },
    )
    expect(excluded.goldHoldings).toEqual([])
  })
})
