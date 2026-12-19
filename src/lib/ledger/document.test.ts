import { describe, expect, it } from 'vitest'
import type { GoldHolding } from '#/lib/gold/types'
import { makeEntry, makeWallet } from '#/test/factories'
import { canonicalGoldHolding, EMPTY_SNAPSHOT, toLedgerDocument } from './document'
import type { Wallet } from './types'

const savedAt = '2026-02-01T00:00:00.000Z'

function makeGoldHolding(overrides: Partial<GoldHolding> = {}): GoldHolding {
  return {
    id: 'g1',
    brand: 'antam',
    weightGrams: 5,
    buyPrice: 7_500_000_00,
    purchasedAt: savedAt,
    note: '',
    linkedEntryId: null,
    deleted: false,
    createdAt: savedAt,
    updatedAt: savedAt,
    ...overrides,
  }
}

describe('toLedgerDocument', () => {
  it('produces identical JSON for the same data in any order', () => {
    const wallets = [makeWallet({ id: 'w2' }), makeWallet({ id: 'w1' }), makeWallet({ id: 'w3' })]
    const entries = [makeEntry({ id: 'e3' }), makeEntry({ id: 'e1' }), makeEntry({ id: 'e2' })]
    const goldHoldings = [makeGoldHolding({ id: 'g3' }), makeGoldHolding({ id: 'g1' }), makeGoldHolding({ id: 'g2' })]

    const a = toLedgerDocument({ wallets, entries, goldHoldings }, savedAt)
    const b = toLedgerDocument(
      {
        wallets: [...wallets].reverse(),
        entries: [entries[1], entries[2], entries[0]],
        goldHoldings: [goldHoldings[1], goldHoldings[2], goldHoldings[0]],
      },
      savedAt,
    )

    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
    expect(a.wallets.map((w) => w.id)).toEqual(['w1', 'w2', 'w3'])
    expect(a.entries.map((e) => e.id)).toEqual(['e1', 'e2', 'e3'])
    expect(a.goldHoldings.map((g) => g.id)).toEqual(['g1', 'g2', 'g3'])
  })

  it('ignores key order and drops local-only fields on wallets and gold holdings', () => {
    const wallet = makeWallet({ id: 'w1' })
    const holding = makeGoldHolding({ id: 'g1', brand: 'ubs', weightGrams: 2, note: 'Receipt #1' })
    // Keys in reverse order plus the step-05 local field, as a stored row may arrive.
    const reorderedWallet = { ...Object.fromEntries(Object.entries(wallet).reverse()), dirty: 1 } as unknown as Wallet
    const reorderedHolding = {
      ...Object.fromEntries(Object.entries(holding).reverse()),
      dirty: 1,
    } as unknown as GoldHolding

    const plain = JSON.stringify(toLedgerDocument({ wallets: [wallet], entries: [], goldHoldings: [holding] }, savedAt))
    const stored = JSON.stringify(
      toLedgerDocument({ wallets: [reorderedWallet], entries: [], goldHoldings: [reorderedHolding] }, savedAt),
    )

    expect(stored).toBe(plain)
    expect(stored).not.toContain('dirty')
    expect(canonicalGoldHolding(reorderedHolding)).toEqual(holding)
    expect(Object.keys(canonicalGoldHolding(reorderedHolding))).toEqual(Object.keys(holding))
  })

  it('does not reorder the snapshot it was given', () => {
    const wallets = [makeWallet({ id: 'w2' }), makeWallet({ id: 'w1' })]
    const goldHoldings = [makeGoldHolding({ id: 'g2' }), makeGoldHolding({ id: 'g1' })]
    toLedgerDocument({ wallets, entries: [], goldHoldings }, savedAt)
    expect(wallets.map((w) => w.id)).toEqual(['w2', 'w1'])
    expect(goldHoldings.map((g) => g.id)).toEqual(['g2', 'g1'])
  })

  it('wraps an empty snapshot with the v2 format header', () => {
    expect(toLedgerDocument(EMPTY_SNAPSHOT, savedAt)).toEqual({
      format: 'treasury-ledger',
      schemaVersion: 2,
      savedAt,
      wallets: [],
      entries: [],
      goldHoldings: [],
    })
  })
})
