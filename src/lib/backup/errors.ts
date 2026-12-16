import { en } from '#/lib/i18n/messages.en'
import type { Messages } from '#/lib/i18n/messages.en'

export type BackupIssueCode = keyof Messages['backup']['issue']

/**
 * One problem in a backup file. The text comes from the messages, so the
 * dialog can show it in the device's language; `message` is the English
 * form, for tests and logs.
 */
export interface BackupIssue {
  /** CSV row, counting the header as row 1. */
  row?: number
  /** Where in a JSON file, e.g. `entries[4].amount`. */
  path?: string
  code: BackupIssueCode
  /** The values the message names, in order. */
  args: string[]
  message: string
}

/** The issue's text in the given language, prefixed with its row or path. */
export function describeIssue(issue: Omit<BackupIssue, 'message'>, m: Messages): string {
  const text = (m.backup.issue[issue.code] as (...args: string[]) => string)(...issue.args)
  if (issue.row !== undefined) return `${m.backup.row(issue.row)}: ${text}`
  if (issue.path) return `${issue.path}: ${text}`
  return text
}

export function backupIssue(
  code: BackupIssueCode,
  args: string[] = [],
  where: { row?: number; path?: string } = {},
): BackupIssue {
  const issue = { ...where, code, args }
  return { ...issue, message: describeIssue(issue, en) }
}

/** A file that cannot be imported. Nothing has been written when this is thrown. */
export class BackupFormatError extends Error {
  override name = 'BackupFormatError'

  constructor(readonly issues: BackupIssue[]) {
    const shown = issues.slice(0, 5).map((i) => i.message)
    if (issues.length > shown.length) shown.push(`+${issues.length - shown.length} more`)
    super(shown.join('\n'))
  }
}
