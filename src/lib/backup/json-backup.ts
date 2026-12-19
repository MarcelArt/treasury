import { toLedgerDocument } from '#/lib/ledger/document'
import { ledgerDocumentSchema } from '#/lib/ledger/schema'
import type { LedgerDocument, LedgerSnapshot } from '#/lib/ledger/types'
import { BackupFormatError, backupIssue } from './errors'
import { validateLedgerIntegrity } from './integrity'

/**
 * The complete backup: the same document as the Drive copy, tombstones and
 * archived wallets included, so a Drive file can be imported too. Indented
 * for people who open it.
 */
export function exportLedgerJson(snapshot: LedgerSnapshot, savedAt: string): string {
  return JSON.stringify(toLedgerDocument(snapshot, savedAt), null, 2)
}

/** `entries[4].amount` for Zod's `['entries', 4, 'amount']`. */
function formatPath(path: readonly PropertyKey[]): string {
  return path.reduce<string>(
    (out, key) => (typeof key === 'number' ? `${out}[${key}]` : out ? `${out}.${String(key)}` : String(key)),
    '',
  )
}

/**
 * `JSON.parse`, then `ledgerDocumentSchema`, then the integrity rules. Throws
 * `BackupFormatError` naming every problem; Zod's name their path.
 */
export function parseLedgerJson(text: string): LedgerDocument {
  let json: unknown
  try {
    json = JSON.parse(text.replace(/^﻿/, ''))
  } catch {
    throw new BackupFormatError([backupIssue('notJson')])
  }

  const header = typeof json === 'object' && json !== null ? (json as Record<string, unknown>) : null
  if (header?.format !== 'treasury-ledger') throw new BackupFormatError([backupIssue('notTreasury')])
  if (header.schemaVersion !== 1 && header.schemaVersion !== 2) {
    throw new BackupFormatError([backupIssue('unsupportedVersion', [String(header.schemaVersion)])])
  }

  const parsed = ledgerDocumentSchema.safeParse(json)
  if (!parsed.success) {
    throw new BackupFormatError(
      parsed.error.issues.map((issue) =>
        backupIssue('invalidValue', [issue.message], { path: formatPath(issue.path) || 'document' }),
      ),
    )
  }

  const issues = validateLedgerIntegrity(parsed.data)
  if (issues.length > 0) throw new BackupFormatError(issues)
  return parsed.data
}
