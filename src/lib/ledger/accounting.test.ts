import { describe, expect, it } from 'vitest'
import { makeEntry } from '#/test/factories'
import {
  cleanWalletLedgerSearch,
  computeWalletLedger,
  walletLedgerSearchSchema,
} from './accounting'

const WALLET_A = 'wallet-a'
const WALLET_B = 'wallet-b'

describe('computeWalletLedger', () => {
  const baseEntries = [
    makeEntry({
      id: 'e-3-transfer',
      walletId: WALLET_A,
      kind: 'expense',
      amount: 150_000,
      description: 'Top up Katering',
      tags: ['internal'],
      transferId: 'xf-1',
      occurredAt: '2026-12-12T08:00:00.000Z',
      createdAt: '2026-12-12T08:00:00.000Z',
    }),
    makeEntry({
      id: 'e-1-income',
      walletId: WALLET_A,
      kind: 'income',
      amount: 850_000,
      description: 'Salary',
      tags: ['work'],
      occurredAt: '2026-12-02T03:00:00.000Z',
      createdAt: '2026-12-02T03:00:00.000Z',
    }),
    makeEntry({
      id: 'e-2-expense',
      walletId: WALLET_A,
      kind: 'expense',
      amount: 186_000,
      description: 'Belanja pasar',
      tags: ['dapur', 'harian'],
      occurredAt: '2026-12-08T05:00:00.000Z',
      createdAt: '2026-12-08T05:00:00.000Z',
    }),
    // Other wallet and deleted entries must be ignored
    makeEntry({
      id: 'e-other-wallet',
      walletId: WALLET_B,
      kind: 'income',
      amount: 150_000,
      description: 'Top up Katering',
      tags: ['internal'],
      transferId: 'xf-1',
      occurredAt: '2026-12-12T08:00:00.000Z',
    }),
    makeEntry({
      id: 'e-deleted',
      walletId: WALLET_A,
      kind: 'expense',
      amount: 999_900,
      description: 'Deleted expense',
      deleted: true,
      occurredAt: '2026-12-05T05:00:00.000Z',
    }),
  ]

  it('(a) computes cashbook debit/credit and newest-first running balance from zero', () => {
    const result = computeWalletLedger(baseEntries, WALLET_A)

    expect(result.walletBalance).toBe(514_000)
    expect(result.totalDebit).toBe(850_000)
    expect(result.totalCredit).toBe(336_000)
    expect(result.net).toBe(514_000)
    expect(result.closingBalance).toBe(514_000)
    expect(result.broughtForward).toBe(0)
    expect(result.showBroughtForward).toBe(false)
    expect(result.hasSubsetFilter).toBe(false)

    expect(
      result.rows.map((r) => ({
        id: r.entry.id,
        debit: r.debit,
        credit: r.credit,
        balance: r.balance,
      })),
    ).toEqual([
      { id: 'e-3-transfer', debit: 0, credit: 150_000, balance: 514_000 },
      { id: 'e-2-expense', debit: 0, credit: 186_000, balance: 664_000 },
      { id: 'e-1-income', debit: 850_000, credit: 0, balance: 850_000 },
    ])
  })

  it('(b) sort: "asc" reverses row order while preserving each entry running balance', () => {
    const result = computeWalletLedger(baseEntries, WALLET_A, { sort: 'asc' })

    expect(result.rows.map((r) => r.entry.id)).toEqual([
      'e-1-income',
      'e-2-expense',
      'e-3-transfer',
    ])
    expect(result.rows.map((r) => r.balance)).toEqual([850_000, 664_000, 514_000])
  })

  it('(c) tie-breaks identical occurredAt deterministically by createdAt then id in both asc and desc', () => {
    const sameTime = '2026-12-10T06:00:00.000Z'
    const tiedEntries = [
      makeEntry({
        id: 'e-id-b',
        walletId: WALLET_A,
        kind: 'expense',
        amount: 20_000,
        occurredAt: sameTime,
        createdAt: '2026-12-10T06:01:00.000Z',
      }),
      makeEntry({
        id: 'e-id-a',
        walletId: WALLET_A,
        kind: 'expense',
        amount: 30_000,
        occurredAt: sameTime,
        createdAt: '2026-12-10T06:01:00.000Z',
      }),
      makeEntry({
        id: 'e-first-created',
        walletId: WALLET_A,
        kind: 'income',
        amount: 100_000,
        occurredAt: sameTime,
        createdAt: '2026-12-10T06:00:30.000Z',
      }),
    ]

    const asc = computeWalletLedger(tiedEntries, WALLET_A, { sort: 'asc' })
    expect(asc.rows.map((r) => [r.entry.id, r.balance])).toEqual([
      ['e-first-created', 100_000],
      ['e-id-a', 70_000],
      ['e-id-b', 50_000],
    ])

    const desc = computeWalletLedger(tiedEntries, WALLET_A, { sort: 'desc' })
    expect(desc.rows.map((r) => [r.entry.id, r.balance])).toEqual([
      ['e-id-b', 50_000],
      ['e-id-a', 70_000],
      ['e-first-created', 100_000],
    ])
  })

  it('(d) computes Brought-forward balance and period closing balance across timezone boundaries', () => {
    const entries = [
      // 2026-12-02 10:00 Asia/Jakarta (prior) -> +850_000
      makeEntry({
        id: 'dec-02',
        walletId: WALLET_A,
        kind: 'income',
        amount: 850_000,
        occurredAt: '2026-12-02T03:00:00.000Z',
      }),
      // 2026-12-10 23:30 Asia/Jakarta (prior) -> -186_000 (closing Dec 10 = 664_000)
      makeEntry({
        id: 'dec-10-late',
        walletId: WALLET_A,
        kind: 'expense',
        amount: 186_000,
        occurredAt: '2026-12-10T16:30:00.000Z',
      }),
      // 2026-12-11 00:30 Asia/Jakarta (UTC Dec 10 17:30 -> inside window!) -> +50_000 (714_000)
      makeEntry({
        id: 'dec-11-early',
        walletId: WALLET_A,
        kind: 'income',
        amount: 50_000,
        transferId: 'xf-in',
        occurredAt: '2026-12-10T17:30:00.000Z',
      }),
      // 2026-12-12 22:00 Asia/Jakarta (inside window) -> -150_000 (564_000)
      makeEntry({
        id: 'dec-12',
        walletId: WALLET_A,
        kind: 'expense',
        amount: 150_000,
        occurredAt: '2026-12-12T15:00:00.000Z',
      }),
      // 2026-12-13 00:30 Asia/Jakarta (UTC Dec 12 17:30 -> after window!) -> -64_000 (walletBalance = 500_000)
      makeEntry({
        id: 'dec-13-early',
        walletId: WALLET_A,
        kind: 'expense',
        amount: 64_000,
        occurredAt: '2026-12-12T17:30:00.000Z',
      }),
    ]

    const result = computeWalletLedger(
      entries,
      WALLET_A,
      { from: '2026-12-11', to: '2026-12-12' },
      'Asia/Jakarta',
    )

    expect(result.showBroughtForward).toBe(true)
    expect(result.broughtForward).toBe(664_000)
    expect(result.totalDebit).toBe(50_000)
    expect(result.totalCredit).toBe(150_000)
    expect(result.net).toBe(-100_000)
    expect(result.closingBalance).toBe(result.broughtForward + result.totalDebit - result.totalCredit)
    expect(result.closingBalance).toBe(564_000)
    expect(result.walletBalance).toBe(500_000)
    expect(result.rows.map((r) => [r.entry.id, r.debit, r.credit, r.balance])).toEqual([
      ['dec-12', 0, 150_000, 564_000],
      ['dec-11-early', 50_000, 0, 714_000],
    ])
  })

  it('(e) hides Brought-forward row when no non-deleted entries exist before `from`', () => {
    const result = computeWalletLedger(
      baseEntries,
      WALLET_A,
      { from: '2026-12-01' },
      'Asia/Jakarta',
    )

    expect(result.showBroughtForward).toBe(false)
    expect(result.broughtForward).toBe(0)
    expect(result.rows).toHaveLength(3)
  })

  it('keeps broughtForward as closingBalance when date window has no entries but prior entries exist', () => {
    const result = computeWalletLedger(
      baseEntries,
      WALLET_A,
      { from: '2026-12-20', to: '2026-12-25' },
      'Asia/Jakarta',
    )

    expect(result.showBroughtForward).toBe(true)
    expect(result.broughtForward).toBe(514_000)
    expect(result.rows).toEqual([])
    expect(result.totalDebit).toBe(0)
    expect(result.totalCredit).toBe(0)
    expect(result.net).toBe(0)
    expect(result.closingBalance).toBe(514_000)
    expect(result.walletBalance).toBe(514_000)
  })

  it('(f) dashes per-row balances and hides Brought-forward under tag, type, or search subset filters', () => {
    const byTag = computeWalletLedger(
      baseEntries,
      WALLET_A,
      { from: '2026-12-05', tags: ['dapur'] },
      'Asia/Jakarta',
    )
    expect(byTag.hasSubsetFilter).toBe(true)
    expect(byTag.showBroughtForward).toBe(false)
    expect(byTag.rows).toHaveLength(1)
    expect(byTag.rows[0].entry.id).toBe('e-2-expense')
    expect(byTag.rows[0].balance).toBeNull()
    expect(byTag.totalDebit).toBe(0)
    expect(byTag.totalCredit).toBe(186_000)
    expect(byTag.net).toBe(-186_000)
    expect(byTag.closingBalance).toBe(-186_000)
    expect(byTag.walletBalance).toBe(514_000)

    // type: 'expense' excludes transfer halves
    const byExpense = computeWalletLedger(baseEntries, WALLET_A, { type: 'expense' })
    expect(byExpense.hasSubsetFilter).toBe(true)
    expect(byExpense.rows.map((r) => r.entry.id)).toEqual(['e-2-expense'])
    expect(byExpense.rows.every((r) => r.balance === null)).toBe(true)

    // type: 'transfer' matches only entries with transferId
    const byTransfer = computeWalletLedger(baseEntries, WALLET_A, { type: 'transfer' })
    expect(byTransfer.hasSubsetFilter).toBe(true)
    expect(byTransfer.rows.map((r) => r.entry.id)).toEqual(['e-3-transfer'])
    expect(byTransfer.rows[0].balance).toBeNull()

    // q matches description or tag, case- and accent-insensitive
    const withAccented = [
      ...baseEntries,
      makeEntry({
        id: 'e-cafe',
        walletId: WALLET_A,
        kind: 'expense',
        amount: 40_000,
        description: 'Café latte',
        tags: ['kopi'],
        occurredAt: '2026-12-13T03:00:00.000Z',
      }),
    ]
    const byQuery = computeWalletLedger(withAccented, WALLET_A, { q: '  PÁSAR  ' })
    expect(byQuery.hasSubsetFilter).toBe(true)
    expect(byQuery.rows.map((r) => r.entry.id)).toEqual(['e-2-expense'])
    expect(byQuery.rows[0].balance).toBeNull()

    const byTagQuery = computeWalletLedger(withAccented, WALLET_A, { q: 'KOPI' })
    expect(byTagQuery.rows.map((r) => r.entry.id)).toEqual(['e-cafe'])
    expect(byTagQuery.rows[0].balance).toBeNull()

    // Whitespace-only q and empty tags do not activate subset filter
    const nonSubset = computeWalletLedger(baseEntries, WALLET_A, { q: '   ', tags: [] })
    expect(nonSubset.hasSubsetFilter).toBe(false)
    expect(nonSubset.rows.every((r) => r.balance !== null)).toBe(true)
  })

  it('tracks negative running balances and incoming transfer halves as debit', () => {
    const entries = [
      makeEntry({
        id: 'e-1-exp',
        walletId: WALLET_A,
        kind: 'expense',
        amount: 250_000,
        occurredAt: '2026-12-01T04:00:00.000Z',
      }),
      makeEntry({
        id: 'e-2-xf-in',
        walletId: WALLET_A,
        kind: 'income',
        amount: 100_000,
        transferId: 'xf-2',
        occurredAt: '2026-12-05T04:00:00.000Z',
      }),
    ]

    const result = computeWalletLedger(entries, WALLET_A, { sort: 'asc' })
    expect(result.walletBalance).toBe(-150_000)
    expect(result.closingBalance).toBe(-150_000)
    expect(result.rows.map((r) => [r.debit, r.credit, r.balance])).toEqual([
      [0, 250_000, -250_000],
      [100_000, 0, -150_000],
    ])
  })
})

describe('walletLedgerSearchSchema & cleanWalletLedgerSearch', () => {
  it('(g) parses malformed search params safely without throwing', () => {
    const parsed = walletLedgerSearchSchema.parse({
      from: 'bad',
      to: '2026-1-5',
      type: 'loan',
      tags: 'not-an-array',
      sort: 'sideways',
      add: 'loan',
    })

    expect(parsed).toEqual({})
    expect(cleanWalletLedgerSearch(parsed)).toEqual({})
  })

  it('preserves valid params and strips empty strings, empty tags, and default desc sort', () => {
    const valid = walletLedgerSearchSchema.parse({
      from: '2026-12-11',
      to: '2026-12-12',
      type: 'transfer',
      tags: ['dapur', 'harian'],
      q: 'pasar',
      sort: 'asc',
      add: 'expense',
      entry: 'e-1',
    })

    expect(valid).toEqual({
      from: '2026-12-11',
      to: '2026-12-12',
      type: 'transfer',
      tags: ['dapur', 'harian'],
      q: 'pasar',
      sort: 'asc',
      add: 'expense',
      entry: 'e-1',
    })
    expect(cleanWalletLedgerSearch(valid)).toEqual(valid)

    expect(
      cleanWalletLedgerSearch({
        from: '',
        to: undefined,
        tags: [],
        q: '   ',
        sort: 'desc',
        entry: '',
      }),
    ).toEqual({})
  })
})
