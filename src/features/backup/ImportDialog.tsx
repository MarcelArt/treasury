import { useEffect, useId, useRef, useState } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import type { Messages } from '#/lib/i18n/messages.en'
import { useLedger } from '#/lib/db/ledger-context'
import { useServices } from '#/lib/services'
import { BackupFormatError, describeIssue } from '#/lib/backup/errors'
import type { BackupIssue } from '#/lib/backup/errors'
import { importLedger, planImport } from '#/lib/backup/import-ledger'
import type { ImportMode, ImportReport } from '#/lib/backup/import-ledger'
import { parseBackupFile } from '#/lib/backup/parse-backup'
import type { ParsedBackup } from '#/lib/backup/parse-backup'
import { toast } from '#/features/feedback/toast-store'
import { useSync } from '#/features/sync/SyncProvider'
import { Dialog } from '#/features/ui/Dialog'
import { Icon } from '#/features/ui/Icon'
import { Sheet } from '#/features/ui/Sheet'

const SHOWN_ISSUES = 5
const REPORT_TOAST_MS = 6000
const ACTION = 'inline-flex min-h-12 min-w-24 items-center justify-center gap-2 rounded-[24px] px-[18px] text-[15px] font-semibold'
const WIDE_KEY = 'key mt-3.5 flex min-h-[52px] w-full items-center justify-center rounded-pill text-base font-bold'

type Step =
  | { kind: 'reading' }
  | { kind: 'invalid'; issues: BackupIssue[] }
  | { kind: 'unreadable' }
  | { kind: 'choose'; backup: ParsedBackup }
  | { kind: 'confirm-replace'; backup: ParsedBackup; removes: { wallets: number; entries: number } }

/** "Imported: 2 wallets added, 148 entries added, and 3 entries updated." */
export function importReportMessage(report: ImportReport, m: Messages, intlLocale: string): string {
  const parts: Array<[number, (n: number) => string]> = [
    [report.wallets.added, m.backup.walletsAdded],
    [report.entries.added, m.backup.entriesAdded],
    [report.wallets.updated, m.backup.walletsUpdated],
    [report.entries.updated, m.backup.entriesUpdated],
    [report.wallets.removed, m.backup.walletsRemoved],
    [report.entries.removed, m.backup.entriesRemoved],
  ]
  const texts = parts.filter(([n]) => n > 0).map(([n, text]) => text(n))
  if (texts.length === 0) return m.backup.nothingChanged
  return m.backup.imported(new Intl.ListFormat(intlLocale, { type: 'conjunction' }).format(texts))
}

/**
 * Imports a chosen backup file in steps: parse it (and list up to five
 * problems if it can't be imported), preview it with the Merge / Replace
 * choice, confirm Replace, then report in a toast and ask for a sync.
 * Nothing is written before the person picks Merge or confirms Replace.
 */
export function ImportDialog({ file, onClose }: { file: File; onClose: () => void }) {
  const { m, intlLocale } = useI18n()
  const { db, repo } = useLedger()
  const services = useServices()
  const sync = useSync()
  const [step, setStep] = useState<Step>({ kind: 'reading' })
  const busy = useRef(false)
  const [importing, setImporting] = useState(false)
  const [failed, setFailed] = useState(false)
  const titleId = useId()
  const bodyId = useId()
  const howId = useId()
  const clock = () => new Date(services.now()).toISOString()

  useEffect(() => {
    let current = true
    file.text().then(
      (text) => {
        if (!current) return
        try {
          setStep({ kind: 'choose', backup: parseBackupFile(file.name, text, new Date(services.now()).toISOString()) })
        } catch (e) {
          setStep(e instanceof BackupFormatError ? { kind: 'invalid', issues: e.issues } : { kind: 'unreadable' })
        }
      },
      () => {
        if (current) setStep({ kind: 'unreadable' })
      },
    )
    return () => {
      current = false
    }
  }, [file, services])

  async function run(mode: ImportMode, backup: ParsedBackup) {
    if (busy.current) return
    busy.current = true
    setImporting(true)
    setFailed(false)
    try {
      const report = await importLedger(db, backup.snapshot, mode, clock, { format: backup.format })
      toast.show({ message: importReportMessage(report, m, intlLocale), durationMs: REPORT_TOAST_MS })
      onClose()
      void sync.trigger('manual')
    } catch {
      setFailed(true)
      if (mode === 'replace') setStep({ kind: 'choose', backup })
    } finally {
      busy.current = false
      setImporting(false)
    }
  }

  async function askReplace(backup: ParsedBackup) {
    if (busy.current) return
    busy.current = true
    setFailed(false)
    try {
      const { report } = planImport(await repo.snapshot(), backup.snapshot, 'replace', clock(), backup.format)
      setStep({
        kind: 'confirm-replace',
        backup,
        removes: { wallets: report.wallets.removed, entries: report.entries.removed },
      })
    } catch {
      setFailed(true)
    } finally {
      busy.current = false
    }
  }

  const close = () => {
    if (!busy.current) onClose()
  }

  if (step.kind === 'confirm-replace') {
    const back = () => {
      if (!busy.current) setStep({ kind: 'choose', backup: step.backup })
    }
    return (
      <Dialog role="alertdialog" labelledBy={titleId} describedBy={bodyId} onClose={back}>
        <h2 id={titleId} className="text-[19px] leading-[1.3] font-bold">
          {m.backup.replaceTitle}
        </h2>
        <p id={bodyId} className="mt-2 text-[15px] leading-[1.45] text-fg-muted">
          {m.backup.replaceBody(step.removes.wallets, step.removes.entries)}
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" data-autofocus className={`key ${ACTION}`} onClick={back}>
            {m.common.cancel}
          </button>
          <button type="button" className={`ink-danger ${ACTION}`} onClick={() => void run('replace', step.backup)}>
            {importing ? m.backup.importing : m.backup.replace}
          </button>
        </div>
      </Dialog>
    )
  }

  const backup = step.kind === 'choose' ? step.backup : null
  let summary: string | null = step.kind === 'reading' ? m.backup.reading : null
  if (backup) {
    summary = m.backup.fileSummary(
      backup.snapshot.wallets.filter((w) => !w.deleted).length,
      backup.snapshot.entries.filter((e) => !e.deleted).length,
    )
    if (backup.savedAt) {
      const date = new Intl.DateTimeFormat(intlLocale, { dateStyle: 'long' }).format(new Date(backup.savedAt))
      summary += `, ${m.backup.savedOn(date)}`
    }
  }

  return (
    <Sheet title={m.backup.importTitle} onClose={close}>
      <div className="slot mt-3.5 flex items-center gap-3 rounded-tile px-3.5 py-3">
        <Icon name="arrowUp" size={22} />
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold break-all">{file.name}</span>
          {summary && (
            <span className="block text-[13px] text-fg-muted" role={step.kind === 'reading' ? 'status' : undefined}>
              {summary}
            </span>
          )}
        </span>
      </div>

      {(step.kind === 'invalid' || step.kind === 'unreadable') && (
        <IssueList issues={step.kind === 'invalid' ? step.issues : []} m={m} />
      )}

      {backup && (
        <div role="group" aria-labelledby={howId} className="mt-4">
          <h3 id={howId} className="text-[13px] font-semibold text-fg-muted">
            {m.backup.how}
          </h3>
          <Choice
            icon="transfer"
            title={m.backup.merge}
            hint={m.backup.mergeHint}
            onClick={() => void run('merge', backup)}
          />
          <Choice
            icon="alert"
            title={m.backup.replace}
            hint={m.backup.replaceHint}
            onClick={() => void askReplace(backup)}
            danger
          />
        </div>
      )}

      {importing && (
        <p role="status" className="mt-3 text-[15px] text-fg-muted">
          {m.backup.importing}
        </p>
      )}
      {failed && (
        <p role="alert" className="mt-3 flex items-start gap-2 text-[15px] font-semibold text-expense">
          <Icon name="alert" size={18} strokeWidth={2} className="mt-0.5" />
          {m.backup.importFailed}
        </p>
      )}

      <button type="button" className={WIDE_KEY} onClick={close}>
        {backup ? m.common.cancel : m.common.close}
      </button>
    </Sheet>
  )
}

function IssueList({ issues, m }: { issues: BackupIssue[]; m: Messages }) {
  const shown = issues.slice(0, SHOWN_ISSUES)
  const more = issues.length - shown.length
  return (
    <div role="alert" className="mt-4">
      <p className="flex items-start gap-2 text-[15px] font-semibold text-expense">
        <Icon name="alert" size={18} strokeWidth={2} className="mt-0.5" />
        {issues.length === 0 ? m.backup.unreadable : m.backup.invalidTitle}
      </p>
      <p className="mt-1 text-[15px] text-fg-muted">{m.backup.invalidBody}</p>
      {shown.length > 0 && (
        <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-[14px] leading-[1.4] break-words">
          {shown.map((issue, i) => (
            <li key={i}>{describeIssue(issue, m)}</li>
          ))}
        </ul>
      )}
      {more > 0 && <p className="mt-1 text-[14px] text-fg-muted">{m.backup.moreIssues(more)}</p>}
    </div>
  )
}

function Choice({
  icon,
  title,
  hint,
  onClick,
  danger = false,
}: {
  icon: 'transfer' | 'alert'
  title: string
  hint: string
  onClick: () => void
  danger?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="plate mt-2.5 flex w-full items-start gap-3 rounded-plate p-3.5 text-left"
    >
      <Icon name={icon} size={22} strokeWidth={danger ? 2 : 1.75} className="mt-0.5 text-fg-muted" />
      <span className="min-w-0">
        <span className={`block text-base font-bold ${danger ? 'text-expense' : ''}`}>{title}</span>
        <span className="mt-[3px] block text-[14px] leading-[1.4] text-fg-muted">{hint}</span>
      </span>
    </button>
  )
}
