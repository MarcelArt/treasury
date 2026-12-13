import { describe, expect, it } from 'vitest'
import { makeEntry, makeWallet } from '#/test/factories'
import { toLedgerDocument } from './document'
import { entryInputSchema, entrySchema, ledgerDocumentSchema, transferInputSchema, walletInputSchema, walletSchema } from './schema'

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
  const document = toLedgerDocument(
    { wallets: [makeWallet({ id: 'A' })], entries: [makeEntry({ walletId: 'A' })] },
    '2026-02-01T00:00:00.000Z',
  )

  it('accepts a document written by toLedgerDocument', () => {
    expect(ledgerDocumentSchema.parse(document)).toEqual(document)
  })

  it('rejects schemaVersion 2 and another format', () => {
    expect(ledgerDocumentSchema.safeParse({ ...document, schemaVersion: 2 }).success).toBe(false)
    expect(ledgerDocumentSchema.safeParse({ ...document, format: 'other' }).success).toBe(false)
  })
})
