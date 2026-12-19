import type { LedgerSnapshot } from '#/lib/ledger/types'
import { parseLedgerCsv } from './csv-backup'
import type { BackupFormat } from './import-ledger'
import { parseLedgerJson } from './json-backup'

export interface ParsedBackup {
  format: BackupFormat
  snapshot: LedgerSnapshot
  /** When a JSON backup was saved; a CSV doesn't say. */
  savedAt: string | null
}

/** By the extension, else by the first non-blank character: `{` means JSON. */
export function detectBackupFormat(fileName: string, text: string): BackupFormat {
  const extension = /\.([^.]+)$/.exec(fileName)?.[1]?.toLowerCase()
  if (extension === 'json') return 'json'
  if (extension === 'csv') return 'csv'
  return text.replace(/^﻿/, '').trimStart().startsWith('{') ? 'json' : 'csv'
}

/** Parses and checks a chosen file; throws `BackupFormatError`. `now` fills a CSV's missing times. */
export function parseBackupFile(fileName: string, text: string, now: string): ParsedBackup {
  const format = detectBackupFormat(fileName, text)
  if (format === 'csv') return { format, snapshot: parseLedgerCsv(text, now), savedAt: null }
  const doc = parseLedgerJson(text)
  return {
    format,
    snapshot: { wallets: doc.wallets, entries: doc.entries, goldHoldings: doc.goldHoldings },
    savedAt: doc.savedAt,
  }
}
