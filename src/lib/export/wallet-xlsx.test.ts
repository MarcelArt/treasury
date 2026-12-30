import { describe, expect, it } from 'vitest'
import type { CellObject } from 'write-excel-file/browser'
import { en } from '#/lib/i18n/messages.en'
import { id } from '#/lib/i18n/messages.id'
import { computeWalletLedger } from '#/lib/ledger/accounting'
import { makeEntry } from '#/test/factories'
import { createXlsx, walletXlsxFileName, walletXlsxRows } from './wallet-xlsx'

const RANGE = { from: '2026-12-01', to: '2026-12-31' }

const ENTRIES = [
  makeEntry({ walletId: 'w', kind: 'expense', amount: 25_000_000, description: 'Belanja', occurredAt: '2026-12-09T09:00:00.000Z' }),
  // 00:05 on 1 December in Jakarta, still November in UTC.
  makeEntry({ walletId: 'w', kind: 'income', amount: 50_000_000, description: 'Pesanan', occurredAt: '2026-11-30T17:05:00.000Z' }),
  makeEntry({ walletId: 'w', kind: 'income', amount: 100_000_000, description: 'Modal', occurredAt: '2026-11-03T02:00:00.000Z' }),
  makeEntry({ walletId: 'w', kind: 'income', amount: 700, description: 'Januari', occurredAt: '2026-12-31T17:00:00.000Z' }),
  makeEntry({ walletId: 'other', kind: 'income', amount: 700, description: 'Other wallet', occurredAt: '2026-12-09T09:00:00.000Z' }),
]

function rowsOf(entries = ENTRIES, language: 'en' | 'id' = 'en', currency = 'IDR') {
  const ledger = computeWalletLedger(entries, 'w', { ...RANGE, sort: 'asc' })
  return walletXlsxRows(ledger, { currency, from: RANGE.from, language, m: language === 'id' ? id : en })
}

/** Cell values, with dates as "YYYY-MM-DD" of the day Excel will show. */
const values = (rows: ReturnType<typeof rowsOf>) =>
  rows.map((row) =>
    row.map((cell) => {
      const value = (cell as CellObject | null)?.value ?? null
      return value instanceof Date ? value.toISOString() : value
    }),
  )

/** The different number formats of the amounts, with `Intl`'s non-breaking spaces as plain ones. */
const formats = (rows: ReturnType<typeof rowsOf>) => [
  ...new Set(
    rows
      .slice(1)
      .flatMap((row) => row.slice(2))
      .flatMap((cell) => (cell as CellObject | null)?.format?.replace(/\u00a0/g, ' ') ?? []),
  ),
]

describe('walletXlsxRows', () => {
  it('lists the range oldest first by local day, after the brought-forward balance', () => {
    expect(values(rowsOf())).toEqual([
      ['Date', 'Description', 'Debit', 'Credit', 'Balance'],
      ['2026-12-01T00:00:00.000Z', 'Brought-forward balance', null, null, 1_000_000],
      ['2026-12-01T00:00:00.000Z', 'Pesanan', 500_000, null, 1_500_000],
      ['2026-12-09T00:00:00.000Z', 'Belanja', null, 250_000, 1_250_000],
    ])
  })

  it('writes the header and the brought-forward row in Indonesian', () => {
    const rows = values(rowsOf(ENTRIES, 'id'))
    expect(rows[0]).toEqual(['Tanggal', 'Keterangan', 'Debit', 'Kredit', 'Saldo'])
    expect(rows[1][1]).toBe('Saldo pindahan')
  })

  it('leaves the brought-forward row out when nothing came before the range', () => {
    expect(values(rowsOf(ENTRIES.slice(0, 2))).map((row) => row[1])).toEqual(['Description', 'Pesanan', 'Belanja'])
  })

  it("shows the wallet's currency on every amount, written as the app writes it", () => {
    expect(formats(rowsOf(ENTRIES, 'en'))).toEqual(['"IDR "#,##0'])
    expect(formats(rowsOf(ENTRIES, 'id'))).toEqual(['"Rp "#,##0'])
    expect(formats(rowsOf(ENTRIES, 'en', 'USD'))).toEqual(['"$"#,##0'])
  })

  it('shows cents in every amount as soon as one amount has them', () => {

    const cents = makeEntry({ walletId: 'w', kind: 'income', amount: 1_050, occurredAt: '2026-12-10T09:00:00.000Z' })
    const rows = rowsOf([...ENTRIES, cents])
    expect(formats(rows)).toEqual(['"IDR "#,##0.00'])
    expect(values(rows)[4][2]).toBe(10.5)
  })
})

describe('createXlsx', () => {
  it('makes an Excel file', async () => {
    const blob = await createXlsx(rowsOf(), 'Entries')
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    // A zip archive, as every .xlsx is.
    const bytes = await new Promise<ArrayBuffer>((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as ArrayBuffer)
      reader.readAsArrayBuffer(blob)
    })
    expect([...new Uint8Array(bytes).slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04])
  })
})

describe('walletXlsxFileName', () => {
  it('names the wallet and the range, without characters a file system refuses', () => {
    expect(walletXlsxFileName('Catering', RANGE.from, RANGE.to)).toBe('treasury-Catering-2026-12-01_2026-12-31.xlsx')
    expect(walletXlsxFileName('Rumah 1/2: "Bogor"', RANGE.from, RANGE.to)).toBe(
      'treasury-Rumah 1-2- -Bogor--2026-12-01_2026-12-31.xlsx',
    )
  })
})
