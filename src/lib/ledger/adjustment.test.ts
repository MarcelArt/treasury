import { describe, expect, it } from 'vitest'
import { makeEntry } from '#/test/factories'
import { balanceAdjustment, walletBalanceAt } from './adjustment'

describe('walletBalanceAt', () => {
  const entries = [
    makeEntry({ walletId: 'A', kind: 'income', amount: 1000, occurredAt: '2026-01-01T00:00:00.000Z' }),
    makeEntry({ walletId: 'A', kind: 'expense', amount: 300, occurredAt: '2026-01-10T00:00:00.000Z' }),
    makeEntry({ walletId: 'A', kind: 'income', amount: 999, occurredAt: '2026-01-05T00:00:00.000Z', deleted: true }),
    makeEntry({ walletId: 'A', kind: 'expense', amount: 50, occurredAt: '2026-02-01T00:00:00.000Z' }),
    makeEntry({ walletId: 'B', kind: 'income', amount: 5000, occurredAt: '2026-01-01T00:00:00.000Z' }),
  ]

  it("sums one wallet's live entries up to and including the moment", () => {
    expect(walletBalanceAt(entries, 'A', '2026-01-10T00:00:00.000Z')).toBe(700)
    expect(walletBalanceAt(entries, 'A', '2026-03-01T00:00:00.000Z')).toBe(650)
  })

  it('leaves out entries that occur later', () => {
    expect(walletBalanceAt(entries, 'A', '2026-01-09T23:59:59.999Z')).toBe(1000)
    expect(walletBalanceAt(entries, 'A', '2025-12-31T00:00:00.000Z')).toBe(0)
  })
})

describe('balanceAdjustment', () => {
  it('records more money than recorded as an income (debit)', () => {
    expect(balanceAdjustment(70_000, 120_000)).toEqual({ kind: 'income', amount: 50_000 })
  })

  it('records less money than recorded as an expense (credit)', () => {
    expect(balanceAdjustment(70_000, 0)).toEqual({ kind: 'expense', amount: 70_000 })
    expect(balanceAdjustment(-500, -2_000)).toEqual({ kind: 'expense', amount: 1_500 })
  })

  it('records nothing when the balance already matches', () => {
    expect(balanceAdjustment(70_000, 70_000)).toBeNull()
  })
})
