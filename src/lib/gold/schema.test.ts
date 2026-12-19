import { describe, expect, it } from 'vitest'
import { MAX_AMOUNT } from '#/lib/money/money'
import {
  goldBrandSchema,
  goldHoldingInputSchema,
  goldHoldingSchema,
  goldPriceSnapshotSchema,
  isPurchasedAtInFuture,
} from './schema'
import type { GoldHolding, GoldPriceSnapshot } from './types'

const T0 = '2026-01-15T12:00:00.000Z'

function makeHolding(overrides: Partial<GoldHolding> = {}): GoldHolding {
  return {
    id: 'gold-1',
    brand: 'antam',
    weightGrams: 5,
    buyPrice: 7_500_000_00,
    purchasedAt: T0,
    note: 'Toko Emas',
    linkedEntryId: null,
    deleted: false,
    createdAt: T0,
    updatedAt: T0,
    ...overrides,
  }
}

function makeSnapshot(overrides: Partial<GoldPriceSnapshot> = {}): GoldPriceSnapshot {
  return {
    id: 1,
    retrievedAt: T0,
    sources: ['https://harga-emas.org'],
    buy: {
      antam: { '1': 1_650_000, '5': 8_025_000 },
      ubs: { '1': 1_620_000, '5': 7_950_000 },
    },
    buyBack: {
      antam: { '1': 1_550_000, '5': 7_750_000 },
      ubs: { '1': 1_510_000, '5': 7_550_000 },
    },
    ...overrides,
  }
}

describe('goldBrandSchema', () => {
  it('accepts antam and ubs and rejects other brands', () => {
    expect(goldBrandSchema.parse('antam')).toBe('antam')
    expect(goldBrandSchema.parse('ubs')).toBe('ubs')
    expect(goldBrandSchema.safeParse('other').success).toBe(false)
    expect(goldBrandSchema.safeParse('ANTAM').success).toBe(false)
  })
})

describe('goldHoldingSchema', () => {
  it('accepts valid Antam and UBS holdings', () => {
    const antam = makeHolding({ brand: 'antam', weightGrams: 0.25, linkedEntryId: 'entry-1' })
    const ubs = makeHolding({ id: 'gold-2', brand: 'ubs', weightGrams: 1.1234, note: '' })

    expect(goldHoldingSchema.parse(antam)).toEqual(antam)
    expect(goldHoldingSchema.parse(ubs)).toEqual(ubs)
  })

  it('trims the note field', () => {
    expect(goldHoldingSchema.parse(makeHolding({ note: '  Cert #42  ' })).note).toBe('Cert #42')
  })

  it.each([
    ['unknown brand', { brand: 'other' }],
    ['zero weight', { weightGrams: 0 }],
    ['negative weight', { weightGrams: -1 }],
    ['non-finite weight', { weightGrams: Number.POSITIVE_INFINITY }],
    ['weight exceeding 100,000g', { weightGrams: 100_001 }],
    ['weight with 5 decimal places', { weightGrams: 0.12345 }],
    ['zero buyPrice', { buyPrice: 0 }],
    ['negative buyPrice', { buyPrice: -100 }],
    ['fractional buyPrice', { buyPrice: 1500.5 }],
    ['buyPrice exceeding MAX_AMOUNT', { buyPrice: MAX_AMOUNT + 1 }],
    ['note over 200 characters', { note: 'x'.repeat(201) }],
    ['empty linkedEntryId', { linkedEntryId: '' }],
    ['invalid purchasedAt', { purchasedAt: '15/01/2026' }],
  ])('rejects %s', (_, overrides) => {
    expect(goldHoldingSchema.safeParse(makeHolding(overrides as Partial<GoldHolding>)).success).toBe(false)
  })
})

describe('goldHoldingInputSchema', () => {
  it('defaults note to empty string and accepts optional purchasedAt and walletId', () => {
    const parsed = goldHoldingInputSchema.parse({
      brand: 'antam',
      weightGrams: 5,
      buyPrice: 7_500_000_00,
    })

    expect(parsed).toEqual({
      brand: 'antam',
      weightGrams: 5,
      buyPrice: 7_500_000_00,
      note: '',
    })

    const linked = goldHoldingInputSchema.parse({
      brand: 'ubs',
      weightGrams: 1.5,
      buyPrice: 2_300_000_00,
      purchasedAt: T0,
      note: '  Gift  ',
      walletId: 'wallet-idr',
    })

    expect(linked).toEqual({
      brand: 'ubs',
      weightGrams: 1.5,
      buyPrice: 2_300_000_00,
      purchasedAt: T0,
      note: 'Gift',
      walletId: 'wallet-idr',
    })
  })

  it('rejects empty string walletId and invalid weight or price', () => {
    expect(
      goldHoldingInputSchema.safeParse({
        brand: 'antam',
        weightGrams: 1,
        buyPrice: 1_500_000_00,
        walletId: '',
      }).success,
    ).toBe(false)

    expect(
      goldHoldingInputSchema.safeParse({
        brand: 'antam',
        weightGrams: 0.12345,
        buyPrice: 1_500_000_00,
      }).success,
    ).toBe(false)
  })
})

describe('goldPriceSnapshotSchema', () => {
  it('accepts a valid snapshot and rejects malformed shapes', () => {
    const snapshot = makeSnapshot()
    expect(goldPriceSnapshotSchema.parse(snapshot)).toEqual(snapshot)

    expect(goldPriceSnapshotSchema.safeParse({ ...snapshot, retrievedAt: 'not-a-date' }).success).toBe(false)
    expect(goldPriceSnapshotSchema.safeParse({ ...snapshot, buy: { antam: { '1': -10 }, ubs: {} } }).success).toBe(false)
    expect(goldPriceSnapshotSchema.safeParse({ ...snapshot, buyBack: { antam: {} } }).success).toBe(false)
  })
})

describe('isPurchasedAtInFuture', () => {
  const nowMs = Date.parse('2026-06-15T10:00:00.000Z')

  it('returns false for past times, exact now, and times within +60s tolerance', () => {
    expect(isPurchasedAtInFuture('2026-06-14T10:00:00.000Z', nowMs)).toBe(false)
    expect(isPurchasedAtInFuture('2026-06-15T10:00:00.000Z', nowMs)).toBe(false)
    expect(isPurchasedAtInFuture('2026-06-15T10:00:45.000Z', nowMs)).toBe(false)
    expect(isPurchasedAtInFuture('2026-06-15T10:01:00.000Z', nowMs)).toBe(false)
  })

  it('returns true for timestamps beyond the +60s tolerance (e.g. +2m)', () => {
    expect(isPurchasedAtInFuture('2026-06-15T10:01:01.000Z', nowMs)).toBe(true)
    expect(isPurchasedAtInFuture('2026-06-15T10:02:00.000Z', nowMs)).toBe(true)
  })

  it('returns false for unparseable timestamps', () => {
    expect(isPurchasedAtInFuture('not-a-timestamp', nowMs)).toBe(false)
  })
})
