import { describe, expect, it } from 'vitest'
import { makeEntry, makeWallet } from '#/test/factories'
import { dateRangePresets, filterEntries } from './history-filters'

const walletA = makeWallet({ id: 'wallet-a', name: 'Personal', currency: 'IDR' })
const walletB = makeWallet({ id: 'wallet-b', name: 'Catering', currency: 'IDR' })

const janExpenseA = makeEntry({
  id: 'e-jan-exp-a',
  walletId: walletA.id,
  kind: 'expense',
  description: 'Kopi Susu',
  tags: ['food', 'drink'],
  occurredAt: '2026-01-10T08:00:00.000Z',
})

const febStartLocalA = makeEntry({
  id: 'e-feb-start',
  walletId: walletA.id,
  kind: 'expense',
  description: 'Café pastry',
  tags: ['food', 'family'],
  // 2026-02-01 00:30 in Asia/Jakarta (UTC+7)
  occurredAt: '2026-01-31T17:30:00.000Z',
})

const febMidIncomeB = makeEntry({
  id: 'e-feb-inc-b',
  walletId: walletB.id,
  kind: 'income',
  description: 'Catering order',
  tags: ['kopi', 'work'],
  occurredAt: '2026-02-15T04:00:00.000Z',
})

const transferOutA = makeEntry({
  id: 'e-xf-out-a',
  walletId: walletA.id,
  kind: 'expense',
  description: 'Working capital',
  tags: ['internal'],
  transferId: 'xf-1',
  occurredAt: '2026-02-20T09:00:00.000Z',
})

const transferInB = makeEntry({
  id: 'e-xf-in-b',
  walletId: walletB.id,
  kind: 'income',
  description: 'Working capital',
  tags: ['internal'],
  transferId: 'xf-1',
  occurredAt: '2026-02-20T09:00:00.000Z',
})

const marStartLocalB = makeEntry({
  id: 'e-mar-start',
  walletId: walletB.id,
  kind: 'expense',
  description: 'Family dinner',
  tags: ['food', 'family', 'dinner'],
  // 2026-03-01 00:30 in Asia/Jakarta (UTC+7)
  occurredAt: '2026-02-28T17:30:00.000Z',
})

const deletedEntry = makeEntry({
  id: 'e-deleted',
  walletId: walletA.id,
  kind: 'expense',
  description: 'Kopi Susu deleted',
  tags: ['food', 'family', 'kopi'],
  deleted: true,
  occurredAt: '2026-02-10T10:00:00.000Z',
})

const fixture = [
  janExpenseA,
  marStartLocalB,
  transferOutA,
  febStartLocalA,
  deletedEntry,
  transferInB,
  febMidIncomeB,
]

describe('filterEntries', () => {
  it('(a) {} returns all non-deleted entries, newest occurredAt first', () => {
    const result = filterEntries(fixture, {})
    expect(result.map((e) => e.id)).toEqual([
      marStartLocalB.id,
      transferOutA.id,
      transferInB.id,
      febMidIncomeB.id,
      febStartLocalA.id,
      janExpenseA.id,
    ])
  })

  it('(b) { wallet: A } returns only wallet A entries, transfer half included', () => {
    const result = filterEntries(fixture, { wallet: walletA.id })
    expect(result.map((e) => e.id)).toEqual([transferOutA.id, febStartLocalA.id, janExpenseA.id])
  })

  it('(c) { type: "expense" } returns expenses without transferId', () => {
    const result = filterEntries(fixture, { type: 'expense' })
    expect(result.map((e) => e.id)).toEqual([marStartLocalB.id, febStartLocalA.id, janExpenseA.id])
  })

  it('(d) { type: "transfer" } returns only the two transfer halves', () => {
    const result = filterEntries(fixture, { type: 'transfer' })
    expect(result.map((e) => e.id)).toEqual([transferOutA.id, transferInB.id])
  })

  it('(e) { tags: ["food", "family"] } returns only entries carrying both tags', () => {
    const result = filterEntries(fixture, { tags: ['food', 'family'] })
    expect(result.map((e) => e.id)).toEqual([marStartLocalB.id, febStartLocalA.id])
  })

  it('(f) inclusive local date range uses the given timeZone (Asia/Jakarta)', () => {
    const result = filterEntries(
      fixture,
      { from: '2026-02-01', to: '2026-02-28' },
      'Asia/Jakarta',
    )
    const ids = result.map((e) => e.id)
    expect(ids).toContain(febStartLocalA.id)
    expect(ids).not.toContain(marStartLocalB.id)
    expect(ids).toEqual([transferOutA.id, transferInB.id, febMidIncomeB.id, febStartLocalA.id])
  })

  it('(g) q matches description or tag, case- and accent-insensitive', () => {
    const kopi = filterEntries(fixture, { q: 'kopi' })
    expect(kopi.map((e) => e.id)).toEqual([febMidIncomeB.id, janExpenseA.id])

    const cafe = filterEntries(fixture, { q: 'cafe' })
    expect(cafe.map((e) => e.id)).toEqual([febStartLocalA.id])

    const accentedQuery = filterEntries(fixture, { q: 'CAFÉ' })
    expect(accentedQuery.map((e) => e.id)).toEqual([febStartLocalA.id])
  })

  it('(h) a deleted entry never matches any filter', () => {
    expect(filterEntries([deletedEntry], {})).toEqual([])
    expect(filterEntries([deletedEntry], { wallet: walletA.id, q: 'kopi' })).toEqual([])
  })

  it('combines wallet, type, tag, date range, and text search', () => {
    const result = filterEntries(
      fixture,
      {
        wallet: walletA.id,
        type: 'expense',
        tags: ['food'],
        from: '2026-02-01',
        to: '2026-02-28',
        q: 'pastry',
      },
      'Asia/Jakarta',
    )
    expect(result.map((e) => e.id)).toEqual([febStartLocalA.id])
  })
})

describe('dateRangePresets', () => {
  it('computes thisMonth, lastMonth, and inclusive last30Days', () => {
    expect(dateRangePresets('2026-12-12')).toEqual({
      thisMonth: { from: '2026-12-01', to: '2026-12-31' },
      lastMonth: { from: '2026-11-01', to: '2026-11-30' },
      last30Days: { from: '2026-11-13', to: '2026-12-12' },
    })
  })
})
