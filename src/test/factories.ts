import type { Entry, Wallet } from '#/lib/ledger/types'

/**
 * Mid-month and mid-day, so the default lands in January 2026 in every time
 * zone and results do not depend on the machine running the tests.
 */
export const FIXED_TIME = '2026-01-15T12:00:00.000Z'

let walletSeq = 0
let entrySeq = 0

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
