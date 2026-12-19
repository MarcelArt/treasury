import type { GoldHolding, GoldPriceSnapshot } from '#/lib/gold/types'
import type { Entry, Wallet } from '#/lib/ledger/types'

/**
 * Mid-month and mid-day, so the default lands in January 2026 in every time
 * zone and results do not depend on the machine running the tests.
 */
export const FIXED_TIME = '2026-01-15T12:00:00.000Z'

let walletSeq = 0
let entrySeq = 0
let goldHoldingSeq = 0

export function makeWallet(overrides: Partial<Wallet> = {}): Wallet {
  walletSeq += 1
  return {
    id: `wallet-${walletSeq}`,
    name: `Wallet ${walletSeq}`,
    currency: 'IDR',
    archived: false,
    deleted: false,
    createdAt: FIXED_TIME,
    updatedAt: FIXED_TIME,
    ...overrides,
  }
}

export function makeEntry(overrides: Partial<Entry> = {}): Entry {
  entrySeq += 1
  return {
    id: `entry-${entrySeq}`,
    walletId: 'wallet-1',
    kind: 'expense',
    amount: 100_000,
    description: `Entry ${entrySeq}`,
    tags: [],
    occurredAt: FIXED_TIME,
    transferId: null,
    deleted: false,
    createdAt: FIXED_TIME,
    updatedAt: FIXED_TIME,
    ...overrides,
  }
}

export function makeGoldHolding(overrides: Partial<GoldHolding> = {}): GoldHolding {
  goldHoldingSeq += 1
  return {
    id: `gold-${goldHoldingSeq}`,
    brand: 'antam',
    weightGrams: 5,
    buyPrice: 750_000_000,
    purchasedAt: FIXED_TIME,
    note: '',
    linkedEntryId: null,
    deleted: false,
    createdAt: FIXED_TIME,
    updatedAt: FIXED_TIME,
    ...overrides,
  }
}

export function makeGoldPriceSnapshot(overrides: Partial<GoldPriceSnapshot> = {}): GoldPriceSnapshot {
  return {
    id: 1,
    retrievedAt: FIXED_TIME,
    sources: ['logammulia', 'ubs'],
    buy: {
      antam: { '0.5': 900_000, '1': 1_700_000, '5': 8_300_000, '10': 16_500_000 },
      ubs: { '0.5': 880_000, '1': 1_680_000, '5': 8_200_000, '10': 16_300_000 },
    },
    buyBack: {
      antam: { '0.5': 800_000, '1': 1_600_000, '5': 7_900_000, '10': 15_800_000 },
      ubs: { '0.5': 780_000, '1': 1_570_000, '5': 7_750_000, '10': 15_500_000 },
    },
    ...overrides,
  }
}
