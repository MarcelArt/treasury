import Papa from 'papaparse'
import { compareStrings } from '#/lib/ledger/compare'
import { newId } from '#/lib/ledger/ids'
import { entrySchema, walletSchema } from '#/lib/ledger/schema'
import { normalizeTags } from '#/lib/ledger/tags'
import type { Entry, EntryKind, LedgerSnapshot, Wallet } from '#/lib/ledger/types'
import { formatAmountForInput, parseAmount } from '#/lib/money/money'
import { BackupFormatError, backupIssue } from './errors'
import type { BackupIssue } from './errors'
import { validateLedgerIntegrity } from './integrity'

/**
 * Treasury's own CSV: one row per entry, for spreadsheets. It can't carry
 * archived or empty wallets, or deleted entries; JSON is the complete backup.
 */
export const CSV_COLUMNS = [
  'entry_id',
  'wallet_id',
  'wallet_name',
  'wallet_currency',
  'kind',
  'amount',
  'description',
  'tags',
  'occurred_at',
  'transfer_id',
  'created_at',
  'updated_at',
] as const

export type CsvColumn = (typeof CSV_COLUMNS)[number]

/** The columns a hand-made file needs; the rest get defaults. */
export const REQUIRED_CSV_COLUMNS: readonly CsvColumn[] = [
  'wallet_name',
  'wallet_currency',
  'kind',
  'amount',
  'description',
  'occurred_at',
]

/** Lets Excel recognise UTF-8, so Indonesian text displays correctly. */
const BOM = '﻿'

/** Tags in one cell: "food|family". A tag that itself contains `|` comes back as two tags. */
const TAG_SEPARATOR = '|'

/** Oldest first, with both halves of a transfer next to each other, expense first. */
function csvOrder(a: Entry, b: Entry): number {
  return (
    compareStrings(a.occurredAt, b.occurredAt) ||
    compareStrings(a.transferId ?? a.id, b.transferId ?? b.id) ||
    compareStrings(a.kind, b.kind) ||
    compareStrings(a.id, b.id)
  )
}

/**
 * One row per non-deleted entry. Amounts are plain decimals with a `.` and no
 * grouping (125000050 → "1250000.50"). Values a spreadsheet would run as a
 * formula (starting with `=`, `+`, `-` or `@`) get a leading `'`, which
 * `parseLedgerCsv` removes again.
 */
export function exportEntriesCsv(snapshot: LedgerSnapshot): string {
  const wallets = new Map(snapshot.wallets.map((w) => [w.id, w]))
  const data = snapshot.entries
    .filter((e) => !e.deleted)
    .sort(csvOrder)
    .map((e) => {
      const wallet = wallets.get(e.walletId)
      return [
        e.id,
        e.walletId,
        wallet?.name ?? '',
        wallet?.currency ?? '',
        e.kind,
        formatAmountForInput(e.amount, 'en-US'),
        e.description,
        e.tags.join(TAG_SEPARATOR),
        e.occurredAt,
        e.transferId ?? '',
        e.createdAt,
        e.updatedAt,
      ]
    })
  return BOM + Papa.unparse({ fields: [...CSV_COLUMNS], data }, { escapeFormulae: true })
}

/** Undoes `escapeFormulae`. */
function unescapeFormula(value: string): string {
  return /^'[=+\-@\t\r]/.test(value) ? value.slice(1) : value
}

/**
 * Treasury writes commas, but a spreadsheet set to Indonesian saves with
 * semicolons; the header line tells which.
 */
function guessDelimiter(text: string): string {
  const end = text.search(/[\r\n]/)
  const header = end === -1 ? text : text.slice(0, end)
  let best = ','
  let bestCount = 0
  for (const delimiter of [',', ';', '\t']) {
    const count = header.split(delimiter).length - 1
    if (count > bestCount) {
      best = delimiter
      bestCount = count
    }
  }
  return best
}

/**
 * `parseAmount(value, 'en-US')`, with grouping commas accepted only in their
 * proper places ("1,250,000.50"). A spreadsheet set to Indonesian may save
 * "1250000,50", which en-US parsing alone would read as 125000050.
 */
function parseCsvAmount(value: string): number | null {
  if (value.includes(',') && !/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(value)) return null
  return parseAmount(value, 'en-US')
}

/** Anything `Date.parse` reads, as `toISOString()`; null when it can't be read. */
function toIso(value: string): string | null {
  const time = Date.parse(value)
  if (Number.isNaN(time)) return null
  const iso = new Date(time).toISOString()
  return entrySchema.shape.occurredAt.safeParse(iso).success ? iso : null
}

interface CsvRow {
  row: number
  entryId: string
  walletId: string
  walletName: string
  currency: string
  kind: EntryKind
  amount: number
  description: string
  tags: string[]
  occurredAt: string
  transferId: string | null
  createdAt: string
  updatedAt: string
}

/**
 * Reads Treasury's own CSV back into wallets and entries; `now` stands in for
 * missing `created_at` and `updated_at`, and stamps the rebuilt wallets.
 * Missing `entry_id`s get new ids. Rows are grouped into wallets by
 * `wallet_id`; a row without one joins the file's wallet with the same name
 * and currency, or a new wallet. Rebuilt wallets are active. Throws
 * `BackupFormatError` listing every problem, with rows counted from the
 * header as row 1.
 */
export function parseLedgerCsv(text: string, now: string): LedgerSnapshot {
  const body = text.replace(/^﻿/, '')
  if (body.trim() === '') throw new BackupFormatError([backupIssue('emptyFile')])

  // Without `header`, record i is row i + 1, which keeps row numbers right
  // when blank lines are skipped below.
  const parsed = Papa.parse<string[]>(body, { delimiter: guessDelimiter(body), skipEmptyLines: false })
  const quoteErrors = parsed.errors.filter((e) => e.type === 'Quotes')
  if (quoteErrors.length > 0) {
    throw new BackupFormatError(
      quoteErrors.map((e) => backupIssue('csvQuotes', [], e.row === undefined ? {} : { row: e.row + 1 })),
    )
  }

  const [headerRecord = [], ...records] = parsed.data
  const header = headerRecord.map((name) => name.trim().toLowerCase())
  const column = Object.fromEntries(CSV_COLUMNS.map((c) => [c, header.indexOf(c)])) as Record<CsvColumn, number>
  const missing = REQUIRED_CSV_COLUMNS.filter((c) => column[c] === -1)
  if (missing.length > 0) throw new BackupFormatError([backupIssue('missingColumns', [missing.join(', ')], { row: 1 })])

  const issues: BackupIssue[] = []
  const rows: CsvRow[] = []
  records.forEach((record, i) => {
    const row = i + 2
    if (record.every((value) => value.trim() === '')) return
    const at = { row }
    if (record.slice(header.length).some((value) => value.trim() !== '')) {
      issues.push(backupIssue('extraValues', [], at))
      return
    }
    const cell = (c: CsvColumn) => (column[c] === -1 ? '' : unescapeFormula(record[column[c]] ?? '').trim())
    const before = issues.length

    const walletName = cell('wallet_name')
    if (!walletSchema.shape.name.safeParse(walletName).success) issues.push(backupIssue('walletName', [], at))
    const currency = cell('wallet_currency').toUpperCase()
    if (!walletSchema.shape.currency.safeParse(currency).success) {
      issues.push(backupIssue('currency', [cell('wallet_currency')], at))
    }
    const kind = cell('kind').toLowerCase()
    if (kind !== 'income' && kind !== 'expense') issues.push(backupIssue('kind', [cell('kind')], at))
    const amount = parseCsvAmount(cell('amount'))
    if (amount === null) issues.push(backupIssue('amount', [cell('amount')], at))
    const description = cell('description')
    if (!entrySchema.shape.description.safeParse(description).success) issues.push(backupIssue('description', [], at))
    const occurredAt = toIso(cell('occurred_at'))
    if (occurredAt === null) issues.push(backupIssue('dateTime', ['occurred_at', cell('occurred_at')], at))
    const stamp = (c: 'created_at' | 'updated_at') => {
      if (cell(c) === '') return now
      const iso = toIso(cell(c))
      if (iso === null) issues.push(backupIssue('dateTime', [c, cell(c)], at))
      return iso ?? now
    }
    const createdAt = stamp('created_at')
    const updatedAt = stamp('updated_at')

    if (issues.length > before || amount === null || occurredAt === null) return
    rows.push({
      row,
      entryId: cell('entry_id') || newId(),
      walletId: cell('wallet_id'),
      walletName,
      currency,
      kind: kind as EntryKind,
      amount,
      description,
      tags: normalizeTags(cell('tags').split(TAG_SEPARATOR)),
      occurredAt,
      transferId: cell('transfer_id') || null,
      createdAt,
      updatedAt,
    })
  })

  const wallets = new Map<string, Wallet>()
  /** The first wallet of the file with each name and currency. */
  const byNameAndCurrency = new Map<string, string>()
  const keyOf = (r: CsvRow) => `${r.currency}\u0000${r.walletName}`
  const addWallet = (id: string, r: CsvRow) => {
    wallets.set(id, {
      id,
      name: r.walletName,
      currency: r.currency,
      archived: false,
      deleted: false,
      createdAt: now,
      updatedAt: now,
    })
    if (!byNameAndCurrency.has(keyOf(r))) byNameAndCurrency.set(keyOf(r), id)
  }
  for (const r of rows) {
    if (!r.walletId) continue
    const wallet = wallets.get(r.walletId)
    if (!wallet) addWallet(r.walletId, r)
    else if (wallet.currency !== r.currency) {
      issues.push(backupIssue('walletCurrencies', [r.walletId, `${wallet.currency}, ${r.currency}`], { row: r.row }))
    }
  }

  const entries: Entry[] = []
  const entryRows: number[] = []
  for (const r of rows) {
    let walletId = r.walletId || byNameAndCurrency.get(keyOf(r))
    if (!walletId) {
      walletId = newId()
      addWallet(walletId, r)
    }
    entries.push({
      id: r.entryId,
      walletId,
      kind: r.kind,
      amount: r.amount,
      description: r.description,
      tags: r.tags,
      occurredAt: r.occurredAt,
      transferId: r.transferId,
      deleted: false,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    })
    entryRows.push(r.row)
  }

  const snapshot: LedgerSnapshot = { wallets: [...wallets.values()], entries, goldHoldings: [] }
  issues.push(...validateLedgerIntegrity(snapshot, { entryRows }))
  if (issues.length > 0) throw new BackupFormatError(issues.sort((a, b) => (a.row ?? 0) - (b.row ?? 0)))
  return snapshot
}
