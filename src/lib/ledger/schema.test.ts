import { describe, expect, it } from 'vitest'
import type { GoldHolding } from '#/lib/gold/types'
import { makeEntry, makeWallet } from '#/test/factories'
import { toLedgerDocument } from './document'
import { entryInputSchema, entrySchema, ledgerDocumentSchema, transferInputSchema, walletInputSchema, walletSchema } from './schema'

const T0 = '2026-02-01T00:00:00.000Z'

function makeGoldHolding(overrides: Partial<GoldHolding> = {}): GoldHolding {
  return {
    id: 'g1',
    brand: 'antam',
    weightGrams: 5,
    buyPrice: 7_500_000_00,
    purchasedAt: T0,
    note: '',
    linkedEntryId: null,
    deleted: false,
    createdAt: T0,
    updatedAt: T0,
    ...overrides,
  }
}

describe('entrySchema', () => {
  it('accepts a valid entry', () => {
    const entry = makeEntry({ tags: ['food'], transferId: 't1' })
    expect(entrySchema.parse(entry)).toEqual(entry)
  })

  it.each([
    ['amount 0', { amount: 0 }],
    ['amount 1.5', { amount: 1.5 }],
    ['a 201-character description', { description: 'x'.repeat(201) }],
    ['a blank description', { description: '   ' }],
    ['a non-normalized tag', { tags: ['Food'] }],
    ['duplicate tags', { tags: ['food', 'food'] }],
    ['a time that is not ISO-8601', { occurredAt: '15/01/2026' }],
  ])('rejects %s', (_, overrides) => {
    expect(entrySchema.safeParse(makeEntry(overrides)).success).toBe(false)
  })

  it('trims the description', () => {
    expect(entrySchema.parse(makeEntry({ description: '  x ' })).description).toBe('x')
  })
})

describe('walletSchema and walletInputSchema', () => {
  it('accepts a valid wallet', () => {
    const wallet = makeWallet()
    expect(walletSchema.parse(wallet)).toEqual(wallet)
  })

  it('rejects a lowercase currency', () => {
    expect(walletInputSchema.safeParse({ name: 'Personal', currency: 'idr' }).success).toBe(false)
    expect(walletInputSchema.parse({ name: ' Personal ', currency: 'IDR' })).toEqual({
      name: 'Personal',
      currency: 'IDR',
    })
  })

  it('rejects an empty or 61-character name', () => {
    expect(walletInputSchema.safeParse({ name: '  ', currency: 'IDR' }).success).toBe(false)
    expect(walletInputSchema.safeParse({ name: 'x'.repeat(61), currency: 'IDR' }).success).toBe(false)
  })
})

describe('entryInputSchema', () => {
  it('takes raw tags and an optional occurredAt, without system fields', () => {
    const input = { walletId: 'A', kind: 'expense', amount: 1250, description: 'Lunch', tags: [' Food '] }
    expect(entryInputSchema.parse(input)).toEqual(input)
  })
})

describe('transferInputSchema', () => {
  const transfer = { fromWalletId: 'A', toWalletId: 'B', amount: 500, description: 'Top up', tags: [] }

  it('accepts two different wallets', () => {
    expect(transferInputSchema.parse(transfer)).toEqual(transfer)
  })

  it('rejects identical from and to wallets', () => {
    const result = transferInputSchema.safeParse({ ...transfer, toWalletId: 'A' })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toEqual(['toWalletId'])
  })
})

describe('ledgerDocumentSchema', () => {
  const holding = makeGoldHolding({ id: 'G1' })
  const document = toLedgerDocument(
    { wallets: [makeWallet({ id: 'A' })], entries: [makeEntry({ walletId: 'A' })], goldHoldings: [holding] },
    T0,
  )

  it('accepts a v2 document written by toLedgerDocument and preserves goldHoldings', () => {
    expect(ledgerDocumentSchema.parse(document)).toEqual(document)
  })

  it('upgrades a v1 document (without goldHoldings) cleanly to schemaVersion 2 with empty goldHoldings', () => {
    const v1Document = {
      format: 'treasury-ledger',
      schemaVersion: 1,
      savedAt: T0,
      wallets: document.wallets,
      entries: document.entries,
    }

    expect(ledgerDocumentSchema.parse(v1Document)).toEqual({
      format: 'treasury-ledger',
      schemaVersion: 2,
      savedAt: T0,
      wallets: document.wallets,
      entries: document.entries,
      goldHoldings: [],
    })
  })

  it('rejects schemaVersion 3 and another format', () => {
    expect(ledgerDocumentSchema.safeParse({ ...document, schemaVersion: 3 }).success).toBe(false)
    expect(ledgerDocumentSchema.safeParse({ ...document, format: 'other' }).success).toBe(false)
  })
})
