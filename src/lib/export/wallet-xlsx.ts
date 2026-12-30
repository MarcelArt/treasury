import type { Row } from 'write-excel-file/browser'
import { INTL_LOCALE } from '#/lib/i18n/i18n'
import type { Messages } from '#/lib/i18n/messages.en'
import type { WalletLedgerResult } from '#/lib/ledger/accounting'
import { dayKeyInZone } from '#/lib/ledger/text-time'
import { formatAmountParts } from '#/lib/money/money'
import type { Language } from '#/lib/settings/device-settings'

/** Characters: date, description, debit, credit, balance. Amounts fit `MAX_AMOUNT` with its currency and separators. */
const COLUMN_WIDTHS = [12, 36, 22, 22, 22]

/** The prefix is Excel's language code, so month names follow Treasury's language and not Excel's. */
const DATE_FORMAT = {
  en: '[$-409]dd mmm yyyy',
  id: '[$-421]dd mmm yyyy',
} as const satisfies Record<Language, string>

/** `write-excel-file` writes a `Date`'s UTC fields, so the calendar day is given as midnight UTC. */
const dayCell = (dayKey: string, format: string) => ({
  value: new Date(`${dayKey}T00:00:00.000Z`),
  type: Date,
  format,
  align: 'left' as const,
})

/**
 * A wallet's ledger as rows of Date, Description, Debit, Credit and Balance,
 * with the header in the person's language. Rows keep the order of `ledger`,
 * so compute it with `sort: 'asc'` for oldest first. Like the ledger on
 * screen, a range with earlier entries starts with the brought-forward
 * balance; without it the first balance wouldn't follow from its row.
 * Amounts are numbers that show the wallet's currency as the app does: "Rp"
 * in Indonesian, "IDR" in English.
 */
export function walletXlsxRows(
  ledger: WalletLedgerResult,
  {
    currency,
    from,
    language,
    m,
    timeZone,
  }: { currency: string; from: string; language: Language; m: Messages; timeZone?: string },
): Row[] {
  const dateFormat = DATE_FORMAT[language]
  const amounts = [ledger.broughtForward, ...ledger.rows.flatMap((row) => [row.debit, row.credit, row.balance ?? 0])]
  // Cents show in every row or in none, so the decimals line up.
  const digits = amounts.some((amount) => amount % 100 !== 0) ? '#,##0.00' : '#,##0'
  // The symbol brings its own space where the language puts one: "Rp ", but "$".
  const amountFormat = `"${formatAmountParts(0, currency, INTL_LOCALE[language]).symbol}"${digits}`
  const amountCell = (hundredths: number) => ({ value: hundredths / 100, type: Number, format: amountFormat })

  const heading = (value: string, align: 'left' | 'right') => ({ value, type: String, fontWeight: 'bold' as const, align })
  const rows: Row[] = [
    [
      heading(m.wallets.ledger.date, 'left'),
      heading(m.entries.description, 'left'),
      heading(m.wallets.ledger.debit, 'right'),
      heading(m.wallets.ledger.credit, 'right'),
      heading(m.wallets.ledger.balance, 'right'),
    ],
  ]

  if (ledger.showBroughtForward) {
    rows.push([
      dayCell(from, dateFormat),
      { value: m.wallets.ledger.broughtForward, type: String },
      null,
      null,
      amountCell(ledger.broughtForward),
    ])
  }

  for (const { entry, debit, credit, balance } of ledger.rows) {
    rows.push([
      dayCell(dayKeyInZone(entry.occurredAt, timeZone), dateFormat),
      { value: entry.description, type: String },
      debit > 0 ? amountCell(debit) : null,
      credit > 0 ? amountCell(credit) : null,
      balance === null ? null : amountCell(balance),
    ])
  }
  return rows
}

/**
 * Landscape, so all five columns fit one printed page. The writer loads on
 * first use; the service worker precaches it, so this also works offline.
 */
export async function createXlsx(rows: Row[], sheetName: string): Promise<Blob> {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  return writeXlsxFile(
    rows,
    {
      sheet: sheetName,
      columns: COLUMN_WIDTHS.map((width) => ({ width })),
      stickyRowsCount: 1,
      orientation: 'landscape',
    },
    { worker: false },
  ).toBlob()
}

/** `treasury-Catering-2026-12-01_2026-12-31.xlsx`, with characters that file systems refuse replaced. */
export function walletXlsxFileName(walletName: string, from: string, to: string): string {
  const safeName = walletName.replace(/[\\/:*?"<>|\p{Cc}]/gu, '-').trim()
  return `treasury-${safeName}-${from}_${to}.xlsx`
}
