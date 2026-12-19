import Papa from 'papaparse'
import { describe, expect, it } from 'vitest'
import { makeEntry, makeWallet } from '#/test/factories'
import type { LedgerSnapshot } from '#/lib/ledger/types'
import { BackupFormatError } from './errors'
import { CSV_COLUMNS, exportEntriesCsv, parseLedgerCsv } from './csv-backup'

const NOW = '2026-12-12T08:00:00.000Z'
const HEADER = CSV_COLUMNS.join(',')
/** The columns a hand-made file needs, in a different order than Treasury writes them. */
const MINIMAL = 'kind,amount,description,occurred_at,wallet_name,wallet_currency'

function ledger(): LedgerSnapshot {
  const personal = makeWallet({ id: 'w-personal', name: 'Personal', currency: 'IDR' })
  const catering = makeWallet({ id: 'w-catering', name: 'Katering Ibu', currency: 'IDR', archived: true })
  return {
    wallets: [personal, catering],
    entries: [
      makeEntry({ id: 'e1', walletId: personal.id, amount: 125_000_050, tags: ['food', 'family'], occurredAt: '2026-01-02T03:04:05.000Z' }),
      makeEntry({ id: 'e2', walletId: personal.id, kind: 'income', amount: 100_000, description: 'Gaji, "bonus"\nDesember', occurredAt: '2026-01-03T00:00:00.000Z' }),
      makeEntry({ id: 'e3', walletId: personal.id, description: 'Gone', deleted: true }),
      makeEntry({ id: 't-out', walletId: personal.id, kind: 'expense', amount: 5_000, transferId: 't1', description: 'Modal' }),
      makeEntry({ id: 't-in', walletId: catering.id, kind: 'income', amount: 5_000, transferId: 't1', description: 'Modal' }),
      makeEntry({ id: 'e4', walletId: catering.id, description: '=SUM(A1:A3) jajan', tags: ['-diskon'] }),
    ],
    goldHoldings: [],
  }
}

function issuesOf(text: string) {
  try {
    parseLedgerCsv(text, NOW)
  } catch (e) {
    if (e instanceof BackupFormatError) return e.issues
    throw e
  }
  throw new Error('Expected a BackupFormatError')
}

describe('exportEntriesCsv', () => {
  it('(a) writes a BOM, the header and one row per live entry, quoting where needed', () => {
    const csv = exportEntriesCsv(ledger())

    expect(csv.startsWith('﻿')).toBe(true)
    expect(csv.slice(1).split('\r\n')[0]).toBe(HEADER)

    const rows = Papa.parse<Record<string, string>>(csv.slice(1), { header: true, skipEmptyLines: true }).data
    // Oldest first; a transfer's halves together, expense first.
    expect(rows.map((r) => r.entry_id)).toEqual(['e1', 'e2', 'e4', 't-out', 't-in'])
    const byId = Object.fromEntries(rows.map((r) => [r.entry_id, r]))
    expect(byId.e1).toMatchObject({ amount: '1250000.50', tags: 'food|family', wallet_name: 'Personal', wallet_currency: 'IDR' })
    expect(byId.e2).toMatchObject({ amount: '1000', description: 'Gaji, "bonus"\nDesember', tags: '' })
    expect(byId['t-in']).toMatchObject({ transfer_id: 't1', wallet_name: 'Katering Ibu' })
    expect(csv).toContain('"Gaji, ""bonus""\nDesember"')
    expect(csv).not.toContain('Gone')
  })

  it('puts a quote mark before values a spreadsheet would run as a formula', () => {
    const csv = exportEntriesCsv(ledger())

    expect(csv).toContain(`"'=SUM(A1:A3) jajan"`)
    expect(csv).toContain(`"'-diskon"`)
  })
})

describe('parseLedgerCsv', () => {
  it('(b) round-trips the entries and rebuilds the wallets', () => {
    const s = ledger()

    const back = parseLedgerCsv(exportEntriesCsv(s), NOW)

    const live = s.entries.filter((e) => !e.deleted)
    const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id)
    expect([...back.entries].sort(byId)).toEqual([...live].sort(byId))
    expect(back.wallets.map((w) => [w.id, w.name, w.currency, w.archived]).sort()).toEqual([
      ['w-catering', 'Katering Ibu', 'IDR', false],
      ['w-personal', 'Personal', 'IDR', false],
    ])
  })

  it('(c) names the row of a bad amount, counting the header as row 1', () => {
    const csv = [
      MINIMAL,
      'expense,1000,Kopi,2026-01-02T03:04:05Z,Personal,IDR',
      'expense,abc,Teh,2026-01-02T03:04:05Z,Personal,IDR',
    ].join('\n')

    const issues = issuesOf(csv)

    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ row: 3, code: 'amount', args: ['abc'] })
    expect(issues[0].message).toBe('Row 3: Amount “abc” must be a positive number with at most 2 decimals, such as 1250000.50.')
  })

  it('(d) rejects a kind other than income or expense', () => {
    const issues = issuesOf([MINIMAL, 'refund,1000,Kopi,2026-01-02T03:04:05Z,Personal,IDR'].join('\n'))

    expect(issues).toMatchObject([{ row: 2, code: 'kind', args: ['refund'] }])
  })

  it('(e) gives new ids where entry_id and wallet_id are missing, one wallet per name and currency', () => {
    const csv = [
      MINIMAL,
      'expense,1000,Kopi,2026-01-02T03:04:05Z,Personal,IDR',
      'income,2500.5,Gaji,2026-01-03,Personal,idr',
      'expense,3,Coffee,2026-01-04T00:00:00Z,Personal,USD',
    ].join('\n')

    const s = parseLedgerCsv(csv, NOW)

    expect(s.wallets).toHaveLength(2)
    const idr = s.wallets.find((w) => w.currency === 'IDR')!
    expect(idr).toMatchObject({ name: 'Personal', archived: false, deleted: false, createdAt: NOW, updatedAt: NOW })
    expect(s.entries.map((e) => e.walletId)).toEqual([idr.id, idr.id, s.wallets.find((w) => w.currency === 'USD')!.id])
    expect(new Set(s.entries.map((e) => e.id)).size).toBe(3)
    expect(s.entries[1]).toMatchObject({ kind: 'income', amount: 250_050, occurredAt: new Date('2026-01-03').toISOString() })
    expect(s.entries[0]).toMatchObject({ tags: [], transferId: null, deleted: false, createdAt: NOW, updatedAt: NOW })
  })

  it('puts a row without wallet_id into the file’s wallet with that name and currency', () => {
    const csv = [
      `wallet_id,${MINIMAL}`,
      ',expense,1000,Kopi,2026-01-02T03:04:05Z,Personal,IDR',
      'w-1,expense,2000,Teh,2026-01-02T03:04:05Z,Personal,IDR',
    ].join('\n')

    const s = parseLedgerCsv(csv, NOW)

    expect(s.wallets.map((w) => w.id)).toEqual(['w-1'])
    expect(s.entries.map((e) => e.walletId)).toEqual(['w-1', 'w-1'])
  })

  it('(f) rejects one wallet_id with two currencies', () => {
    const csv = [
      `wallet_id,${MINIMAL}`,
      'w-1,expense,1000,Kopi,2026-01-02T03:04:05Z,Personal,IDR',
      'w-1,expense,3,Coffee,2026-01-02T03:04:05Z,Personal,USD',
    ].join('\n')

    expect(issuesOf(csv)).toMatchObject([{ row: 3, code: 'walletCurrencies', args: ['w-1', 'IDR, USD'] }])
  })

  it('lists the missing required columns', () => {
    expect(issuesOf('entry_id,kind,amount\ne1,expense,1000')).toMatchObject([
      { row: 1, code: 'missingColumns', args: ['wallet_name, wallet_currency, description, occurred_at'] },
    ])
  })

  it('collects every problem of every row, in row order', () => {
    const csv = [
      MINIMAL,
      ',0,,yesterday,,RUPIAH',
      'expense,1000,Kopi,2026-01-02T03:04:05Z,Personal,IDR,surplus',
    ].join('\n')

    expect(issuesOf(csv).map((i) => `${i.row} ${i.code}`)).toEqual([
      '2 walletName',
      '2 currency',
      '2 kind',
      '2 amount',
      '2 description',
      '2 dateTime',
      '3 extraValues',
    ])
  })

  it('reads a semicolon-separated file and skips blank lines without losing count', () => {
    const csv = [
      MINIMAL.replaceAll(',', ';'),
      'expense;1000;Kopi, susu;2026-01-02T03:04:05Z;Personal;IDR',
      '',
      ';;;;;',
      'expense;-5;Teh;2026-01-02T03:04:05Z;Personal;IDR',
    ].join('\r\n')

    expect(issuesOf(csv)).toMatchObject([{ row: 5, code: 'amount' }])
  })

  it('refuses an amount with a comma decimal, which en-US would misread', () => {
    const csv = [MINIMAL, 'expense,"1250000,50",Kopi,2026-01-02T03:04:05Z,Personal,IDR'].join('\n')

    expect(issuesOf(csv)).toMatchObject([{ row: 2, code: 'amount', args: ['1250000,50'] }])
    const grouped = [MINIMAL, 'expense,"1,250,000.50",Kopi,2026-01-02T03:04:05Z,Personal,IDR'].join('\n')
    expect(parseLedgerCsv(grouped, NOW).entries[0].amount).toBe(125_000_050)
  })

  it('checks transfer pairs and duplicate ids, by row', () => {
    const csv = [
      `entry_id,transfer_id,${MINIMAL}`,
      'a,t1,expense,1000,Modal,2026-01-02T03:04:05Z,Personal,IDR',
      'a,,expense,1000,Kopi,2026-01-02T03:04:05Z,Personal,IDR',
    ].join('\n')

    expect(issuesOf(csv).map((i) => `${i.row} ${i.code}`)).toEqual(['2 transferHalves', '3 duplicateId'])
  })

  it('rejects an empty file and an unclosed quote', () => {
    expect(issuesOf('﻿  \n')).toMatchObject([{ code: 'emptyFile' }])
    expect(issuesOf([MINIMAL, 'expense,1000,"Kopi,2026-01-02T03:04:05Z,Personal,IDR'].join('\n'))[0]).toMatchObject({
      code: 'csvQuotes',
    })
  })
})
