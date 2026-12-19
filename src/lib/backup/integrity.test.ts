import { describe, expect, it } from 'vitest'
import { makeEntry, makeGoldHolding, makeWallet } from '#/test/factories'
import type { LedgerSnapshot } from '#/lib/ledger/types'
import { validateLedgerIntegrity } from './integrity'

function ledger(): LedgerSnapshot {
  const idr = makeWallet({ id: 'idr', currency: 'IDR' })
  const idr2 = makeWallet({ id: 'idr2', currency: 'IDR' })
  const usd = makeWallet({ id: 'usd', currency: 'USD' })
  return {
    wallets: [idr, idr2, usd],
    entries: [
      makeEntry({ id: 'plain', walletId: 'idr' }),
      makeEntry({ id: 't-out', walletId: 'idr', kind: 'expense', amount: 5_000, transferId: 't1' }),
      makeEntry({ id: 't-in', walletId: 'idr2', kind: 'income', amount: 5_000, transferId: 't1' }),
    ],
    goldHoldings: [],
  }
}

describe('validateLedgerIntegrity', () => {
  it('finds nothing wrong with a clean snapshot', () => {
    expect(validateLedgerIntegrity(ledger())).toEqual([])
  })

  it('reports an entry in a wallet the file lacks', () => {
    const s = ledger()
    s.entries.push(makeEntry({ id: 'lost', walletId: 'nowhere' }))

    const issues = validateLedgerIntegrity(s)

    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ code: 'unknownWallet', path: 'entries[3]', args: ['nowhere'] })
  })

  it('reports a transfer with one half', () => {
    const s = ledger()
    s.entries = s.entries.filter((e) => e.id !== 't-in')

    const issues = validateLedgerIntegrity(s)

    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ code: 'transferHalves', args: ['t1'] })
  })

  it('reports a transfer whose halves have different amounts', () => {
    const s = ledger()
    s.entries[2] = { ...s.entries[2], amount: 6_000 }

    const issues = validateLedgerIntegrity(s)

    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ code: 'transferAmounts', args: ['t1'] })
  })

  it('reports a transfer between IDR and USD', () => {
    const s = ledger()
    s.entries[2] = { ...s.entries[2], walletId: 'usd' }

    const issues = validateLedgerIntegrity(s)

    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ code: 'transferCurrency', args: ['t1'] })
  })

  it('reports a duplicate id', () => {
    const s = ledger()
    s.entries.push(makeEntry({ id: 'plain', walletId: 'idr2' }))

    const issues = validateLedgerIntegrity(s)

    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ code: 'duplicateId', path: 'entries[3]', args: ['plain'] })
  })

  it('reports both halves of a transfer in one wallet', () => {
    const s = ledger()
    s.entries[2] = { ...s.entries[2], walletId: 'idr' }

    expect(validateLedgerIntegrity(s).map((i) => i.code)).toEqual(['transferWallets'])
  })

  it('skips a deleted transfer, whose wallets may have changed currency since', () => {
    const s = ledger()
    s.entries[1] = { ...s.entries[1], deleted: true }
    s.entries[2] = { ...s.entries[2], walletId: 'usd', deleted: true }

    expect(validateLedgerIntegrity(s)).toEqual([])
  })

  it('names CSV rows instead of paths when given them', () => {
    const s = ledger()
    s.entries.push(makeEntry({ id: 'lost', walletId: 'nowhere' }))

    const [issue] = validateLedgerIntegrity(s, { entryRows: [2, 3, 4, 5] })

    expect(issue).toMatchObject({ row: 5, code: 'unknownWallet' })
    expect(issue.path).toBeUndefined()
    expect(issue.message).toBe("Row 5: Wallet nowhere isn't in the file.")
  })

  it('accepts a live gold holding linked to a live IDR entry and standalone holdings', () => {
    const s = ledger()
    s.goldHoldings = [
      makeGoldHolding({ id: 'g1', linkedEntryId: null }),
      makeGoldHolding({ id: 'g2', linkedEntryId: 'plain' }),
    ]
    expect(validateLedgerIntegrity(s)).toEqual([])
  })

  it('reports duplicate gold holding ids', () => {
    const s = ledger()
    s.goldHoldings = [makeGoldHolding({ id: 'g1' }), makeGoldHolding({ id: 'g1' })]

    const issues = validateLedgerIntegrity(s)
    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ code: 'duplicateId', path: 'goldHoldings[1]', args: ['g1'] })
  })

  it('reports a live gold holding whose linkedEntryId is missing or deleted', () => {
    const s = ledger()
    s.entries.push(makeEntry({ id: 'gone', walletId: 'idr', deleted: true }))
    s.goldHoldings = [
      makeGoldHolding({ id: 'g-missing', linkedEntryId: 'no-such-entry' }),
      makeGoldHolding({ id: 'g-deleted', linkedEntryId: 'gone' }),
    ]

    const issues = validateLedgerIntegrity(s)
    expect(issues).toMatchObject([
      { code: 'unknownGoldLinkedEntry', path: 'goldHoldings[0]', args: ['no-such-entry'] },
      { code: 'unknownGoldLinkedEntry', path: 'goldHoldings[1]', args: ['gone'] },
    ])
  })

  it('reports a live gold holding linked to a non-IDR wallet entry', () => {
    const s = ledger()
    s.entries.push(makeEntry({ id: 'usd-exp', walletId: 'usd', kind: 'expense' }))
    s.goldHoldings = [makeGoldHolding({ id: 'g-usd', linkedEntryId: 'usd-exp' })]

    const issues = validateLedgerIntegrity(s)
    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ code: 'goldLinkedEntryCurrency', path: 'goldHoldings[0]', args: ['usd-exp'] })
  })

  it('skips linkedEntryId checks for deleted gold holdings', () => {
    const s = ledger()
    s.entries.push(makeEntry({ id: 'gone', walletId: 'usd', deleted: true }))
    s.goldHoldings = [makeGoldHolding({ id: 'g-tomb', linkedEntryId: 'gone', deleted: true })]

    expect(validateLedgerIntegrity(s)).toEqual([])
  })
})
