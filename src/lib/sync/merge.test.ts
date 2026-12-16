import { describe, expect, it } from 'vitest'
import { makeEntry, makeWallet } from '#/test/factories'
import { EMPTY_SNAPSHOT } from '#/lib/ledger/document'
import { mergeLedgers } from './merge'

const T1 = '2026-03-01T10:00:00.000Z'
const T2 = '2026-03-01T11:00:00.000Z'

describe('mergeLedgers', () => {
  it('uploads a record only the local copy has', () => {
    const w = makeWallet()
    const e = makeEntry({ walletId: w.id })
    const r = mergeLedgers({ wallets: [w], entries: [e] }, EMPTY_SNAPSHOT)

    expect(r.merged).toEqual({ wallets: [w], entries: [e] })
    expect(r.applyLocally).toEqual(EMPTY_SNAPSHOT)
    expect(r.needsUpload).toBe(true)
  })

  it('applies a record only the remote has, without uploading', () => {
    const w = makeWallet()
    const e = makeEntry({ walletId: w.id })
    const r = mergeLedgers(EMPTY_SNAPSHOT, { wallets: [w], entries: [e] })

    expect(r.merged).toEqual({ wallets: [w], entries: [e] })
    expect(r.applyLocally).toEqual({ wallets: [w], entries: [e] })
    expect(r.needsUpload).toBe(false)
  })

  it('keeps the newer local wallet and entry and uploads them', () => {
    const w = makeWallet({ name: 'Old', updatedAt: T1 })
    const e = makeEntry({ description: 'Old', updatedAt: T1 })
    const newerW = { ...w, name: 'New', updatedAt: T2 }
    const newerE = { ...e, description: 'New', updatedAt: T2 }
    const r = mergeLedgers({ wallets: [newerW], entries: [newerE] }, { wallets: [w], entries: [e] })

    expect(r.merged).toEqual({ wallets: [newerW], entries: [newerE] })
    expect(r.applyLocally).toEqual(EMPTY_SNAPSHOT)
    expect(r.needsUpload).toBe(true)
  })

  it('takes the newer remote wallet and entry and applies them locally', () => {
    const w = makeWallet({ name: 'Old', updatedAt: T1 })
    const e = makeEntry({ description: 'Old', updatedAt: T1 })
    const newerW = { ...w, name: 'New', updatedAt: T2 }
    const newerE = { ...e, description: 'New', updatedAt: T2 }
    const r = mergeLedgers({ wallets: [w], entries: [e] }, { wallets: [newerW], entries: [newerE] })

    expect(r.merged).toEqual({ wallets: [newerW], entries: [newerE] })
    expect(r.applyLocally).toEqual({ wallets: [newerW], entries: [newerE] })
    expect(r.needsUpload).toBe(false)
  })

  it('lets the remote win equal timestamps with different content', () => {
    const w = makeWallet({ name: 'Mine', updatedAt: T1 })
    const e = makeEntry({ description: 'Mine', updatedAt: T1 })
    const theirsW = { ...w, name: 'Theirs' }
    const theirsE = { ...e, description: 'Theirs' }
    const r = mergeLedgers({ wallets: [w], entries: [e] }, { wallets: [theirsW], entries: [theirsE] })

    expect(r.merged).toEqual({ wallets: [theirsW], entries: [theirsE] })
    expect(r.applyLocally).toEqual({ wallets: [theirsW], entries: [theirsE] })
    expect(r.needsUpload).toBe(false)
  })

  it('does nothing for identical records, whatever their key order', () => {
    const w = makeWallet({ updatedAt: T1 })
    const e = makeEntry({ updatedAt: T1, tags: ['kopi'] })
    const reordered = Object.fromEntries(Object.entries(e).reverse()) as typeof e
    const r = mergeLedgers({ wallets: [w], entries: [e] }, { wallets: [{ ...w }], entries: [reordered] })

    expect(r.applyLocally).toEqual(EMPTY_SNAPSHOT)
    expect(r.needsUpload).toBe(false)
    expect(r.merged.entries).toHaveLength(1)
  })

  it('lets a newer tombstone beat an older edit, on either side', () => {
    const edited = makeEntry({ description: 'Edited', updatedAt: T1 })
    const deleted = { ...edited, deleted: true, updatedAt: T2 }
    const deletedWallet = makeWallet({ deleted: true, updatedAt: T2 })
    const editedWallet = { ...deletedWallet, name: 'Renamed', deleted: false, updatedAt: T1 }

    const remoteDelete = mergeLedgers({ wallets: [], entries: [edited] }, { wallets: [], entries: [deleted] })
    expect(remoteDelete.merged.entries).toEqual([deleted])
    expect(remoteDelete.applyLocally.entries).toEqual([deleted])

    const localDelete = mergeLedgers({ wallets: [deletedWallet], entries: [] }, { wallets: [editedWallet], entries: [] })
    expect(localDelete.merged.wallets).toEqual([deletedWallet])
    expect(localDelete.needsUpload).toBe(true)
  })

  it('merges a mix of records from both sides', () => {
    const shared = makeEntry({ updatedAt: T1 })
    const mine = makeEntry()
    const theirs = makeEntry()
    const r = mergeLedgers({ wallets: [], entries: [shared, mine] }, { wallets: [], entries: [theirs, shared] })

    expect(r.merged.entries.map((e) => e.id).sort()).toEqual([shared.id, mine.id, theirs.id].sort())
    expect(r.applyLocally.entries).toEqual([theirs])
    expect(r.needsUpload).toBe(true)
  })
})
