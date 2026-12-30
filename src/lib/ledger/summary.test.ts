import { describe, expect, it } from 'vitest'
import { makeEntry, makeWallet } from '#/test/factories'
import { monthKey, monthlyCashflow, monthlySummary, monthSeries, tagBreakdown } from './summary'

// Factory entries default to 2026-01-15T12:00Z: January in every time zone.
const A = makeWallet({ id: 'A', currency: 'IDR' })
const B = makeWallet({ id: 'B', currency: 'IDR' })
const C = makeWallet({ id: 'C', currency: 'USD' })
const wallets = [A, B, C]

const transferOut = makeEntry({ walletId: 'A', kind: 'expense', amount: 50_000, transferId: 't1', tags: ['food'] })
const transferIn = makeEntry({ walletId: 'B', kind: 'income', amount: 50_000, transferId: 't1', tags: ['food'] })
const expenseA = makeEntry({ walletId: 'A', kind: 'expense', amount: 100_000, tags: ['food', 'family'] })
const incomeB = makeEntry({ walletId: 'B', kind: 'income', amount: 1_000_000 })
const untaggedA = makeEntry({ walletId: 'A', kind: 'expense', amount: 20_000 })
const deletedA = makeEntry({ walletId: 'A', kind: 'expense', amount: 7_000_000, deleted: true, tags: ['food'] })
const otherMonthA = makeEntry({ walletId: 'A', kind: 'expense', amount: 3_000, occurredAt: '2025-12-10T12:00:00.000Z' })
const expenseC = makeEntry({ walletId: 'C', kind: 'expense', amount: 1000, tags: ['food', 'travel'] })

const entries = [transferOut, transferIn, expenseA, incomeB, untaggedA, deletedA, otherMonthA, expenseC]
const january = { month: '2026-01', timeZone: 'UTC' }

describe('monthKey', () => {
  it('uses the calendar month of the given time zone', () => {
    expect(monthKey('2026-01-31T17:30:00Z', 'Asia/Jakarta')).toBe('2026-02')
    expect(monthKey('2026-01-31T17:30:00Z', 'UTC')).toBe('2026-01')
    expect(monthKey('2026-03-01T03:00:00Z', 'America/New_York')).toBe('2026-02')
  })
})

describe('monthlySummary', () => {
  it('excludes transfer entries across all wallets', () => {
    expect(monthlySummary(entries, wallets, january)).toEqual([
      { currency: 'IDR', income: 1_000_000, expense: 120_000, net: 880_000 },
      { currency: 'USD', income: 0, expense: 1000, net: -1000 },
    ])
  })

  it('includes transfer entries for a single wallet', () => {
    expect(monthlySummary(entries, wallets, { ...january, walletId: 'A' })).toEqual([
      { currency: 'IDR', income: 0, expense: 170_000, net: -170_000 },
    ])
    expect(monthlySummary(entries, wallets, { ...january, walletId: 'B' })).toEqual([
      { currency: 'IDR', income: 1_050_000, expense: 0, net: 1_050_000 },
    ])
  })

  it('counts an entry in the month of the scope time zone', () => {
    const lateJanuary = makeEntry({ walletId: 'A', kind: 'expense', amount: 500, occurredAt: '2026-01-31T17:30:00Z' })
    const jakarta = (month: string) => monthlySummary([lateJanuary], wallets, { month, timeZone: 'Asia/Jakarta' })
    expect(jakarta('2026-02')).toEqual([{ currency: 'IDR', income: 0, expense: 500, net: -500 }])
    expect(jakarta('2026-01')).toEqual([])
  })

  it('returns no rows for a month without entries', () => {
    expect(monthlySummary(entries, wallets, { month: '2026-03', timeZone: 'UTC' })).toEqual([])
  })

  it('skips entries whose wallet is unknown', () => {
    expect(monthlySummary([makeEntry({ walletId: 'gone' })], wallets, january)).toEqual([])
  })
})

describe('tagBreakdown', () => {
  it('totals expenses per currency and tag, excluding transfers', () => {
    expect(tagBreakdown(entries, wallets, january)).toEqual([
      { currency: 'IDR', tag: 'family', total: 100_000 },
      { currency: 'IDR', tag: 'food', total: 100_000 },
      { currency: 'IDR', tag: '', total: 20_000 },
      { currency: 'USD', tag: 'food', total: 1000 },
      { currency: 'USD', tag: 'travel', total: 1000 },
    ])
  })

  it('excludes transfers even for a single wallet', () => {
    expect(tagBreakdown(entries, wallets, { ...january, walletId: 'A' })).toEqual([
      { currency: 'IDR', tag: 'family', total: 100_000 },
      { currency: 'IDR', tag: 'food', total: 100_000 },
      { currency: 'IDR', tag: '', total: 20_000 },
    ])
  })

  it('sorts by largest total within a currency', () => {
    const rows = tagBreakdown(
      [
        makeEntry({ walletId: 'A', amount: 10, tags: ['small'] }),
        makeEntry({ walletId: 'A', amount: 900, tags: ['big'] }),
      ],
      wallets,
      january,
    )
    expect(rows.map((r) => r.tag)).toEqual(['big', 'small'])
  })
})

describe('monthSeries', () => {
  it('returns the last months ending at the given month, oldest first', () => {
    expect(monthSeries('2026-02', 3)).toEqual(['2025-12', '2026-01', '2026-02'])
    expect(monthSeries('2026-12', 1)).toEqual(['2026-12'])
    expect(monthSeries('2026-12', 0)).toEqual([])
  })

  it('rejects an invalid month key', () => {
    expect(() => monthSeries('2026-13', 3)).toThrow(RangeError)
    expect(() => monthSeries('Jan 2026', 3)).toThrow(RangeError)
  })
})

describe('monthlyCashflow', () => {
  it('splits income and expense by tag set, largest first, adding up to each total', () => {
    const more = makeEntry({ walletId: 'B', kind: 'expense', amount: 30_000, tags: ['family', 'food'] })
    const [idr, usd] = monthlyCashflow([...entries, more], wallets, january)
    expect(idr).toEqual({
      currency: 'IDR',
      income: 1_000_000,
      expense: 150_000,
      net: 850_000,
      incomeParts: [{ tags: [], total: 1_000_000 }],
      // The same tags in another order are one part; an entry never counts twice.
      expenseParts: [
        { tags: ['family', 'food'], total: 130_000 },
        { tags: [], total: 20_000 },
      ],
    })
    expect(usd.expenseParts).toEqual([{ tags: ['food', 'travel'], total: 1000 }])
    expect(usd.incomeParts).toEqual([])
  })

  it('leaves out transfers across wallets, deleted entries and other months', () => {
    expect(monthlyCashflow([transferOut, transferIn, deletedA, otherMonthA], wallets, january)).toEqual([])
  })
})
