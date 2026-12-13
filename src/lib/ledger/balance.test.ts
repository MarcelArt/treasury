import { describe, expect, it } from 'vitest'
import { makeEntry, makeWallet } from '#/test/factories'
import { totalsByCurrency, walletBalances } from './balance'

describe('walletBalances', () => {
  it('is incomes minus expenses, ignoring deleted entries, and may be negative', () => {
    const balances = walletBalances([
      makeEntry({ walletId: 'A', kind: 'income', amount: 1000 }),
      makeEntry({ walletId: 'A', kind: 'expense', amount: 300 }),
      makeEntry({ walletId: 'A', kind: 'income', amount: 999, deleted: true }),
      makeEntry({ walletId: 'B', kind: 'expense', amount: 250 }),
    ])
    expect(balances.get('A')).toBe(700)
    expect(balances.get('B')).toBe(-250)
  })

  it('counts both halves of a transfer in their own wallets', () => {
    const balances = walletBalances([
      makeEntry({ walletId: 'A', kind: 'expense', amount: 400, transferId: 't1' }),
      makeEntry({ walletId: 'B', kind: 'income', amount: 400, transferId: 't1' }),
    ])
    expect(balances.get('A')).toBe(-400)
    expect(balances.get('B')).toBe(400)
  })

  it('has no entry for a wallet without entries', () => {
    expect(walletBalances([]).size).toBe(0)
  })
})

describe('totalsByCurrency', () => {
  it('sums active wallets per currency, sorted by currency code', () => {
    const wallets = [
      makeWallet({ id: 'usd', currency: 'USD' }),
      makeWallet({ id: 'idr1', currency: 'IDR' }),
      makeWallet({ id: 'idr2', currency: 'IDR' }),
      makeWallet({ id: 'idr-archived', currency: 'IDR', archived: true }),
      makeWallet({ id: 'sgd-deleted', currency: 'SGD', deleted: true }),
    ]
    const balances = new Map([
      ['usd', 1250],
      ['idr1', 500_000],
      ['idr2', -100_000],
      ['idr-archived', 9_999_999],
    ])
    expect(totalsByCurrency(wallets, balances)).toEqual([
      { currency: 'IDR', total: 400_000 },
      { currency: 'USD', total: 1250 },
    ])
  })

  it('shows a zero total for an active wallet with no entries', () => {
    expect(totalsByCurrency([makeWallet({ currency: 'EUR' })], new Map())).toEqual([{ currency: 'EUR', total: 0 }])
  })
})
