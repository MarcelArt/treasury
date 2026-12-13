import { describe, expect, it } from 'vitest'
import { makeEntry, makeWallet } from '#/test/factories'
import { EMPTY_SNAPSHOT, toLedgerDocument } from './document'
import type { Wallet } from './types'

const savedAt = '2026-02-01T00:00:00.000Z'

describe('toLedgerDocument', () => {
  it('produces identical JSON for the same data in any order', () => {
    const wallets = [makeWallet({ id: 'w2' }), makeWallet({ id: 'w1' }), makeWallet({ id: 'w3' })]
    const entries = [makeEntry({ id: 'e3' }), makeEntry({ id: 'e1' }), makeEntry({ id: 'e2' })]

    const a = toLedgerDocument({ wallets, entries }, savedAt)
    const b = toLedgerDocument({ wallets: [...wallets].reverse(), entries: [entries[1], entries[2], entries[0]] }, savedAt)

    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
    expect(a.wallets.map((w) => w.id)).toEqual(['w1', 'w2', 'w3'])
    expect(a.entries.map((e) => e.id)).toEqual(['e1', 'e2', 'e3'])
  })

  it('ignores key order and drops local-only fields', () => {
    const wallet = makeWallet({ id: 'w1' })
    // Keys in reverse order plus the step-05 local field, as a stored row may arrive.
    const reordered = { ...Object.fromEntries(Object.entries(wallet).reverse()), dirty: 1 } as unknown as Wallet

    const plain = JSON.stringify(toLedgerDocument({ wallets: [wallet], entries: [] }, savedAt))
    const stored = JSON.stringify(toLedgerDocument({ wallets: [reordered], entries: [] }, savedAt))

    expect(stored).toBe(plain)
    expect(stored).not.toContain('dirty')
  })

  it('does not reorder the snapshot it was given', () => {
    const wallets = [makeWallet({ id: 'w2' }), makeWallet({ id: 'w1' })]
    toLedgerDocument({ wallets, entries: [] }, savedAt)
    expect(wallets.map((w) => w.id)).toEqual(['w2', 'w1'])
  })

  it('wraps an empty snapshot with the format header', () => {
    expect(toLedgerDocument(EMPTY_SNAPSHOT, savedAt)).toEqual({
      format: 'treasury-ledger',
      schemaVersion: 1,
      savedAt,
      wallets: [],
      entries: [],
    })
  })
})
