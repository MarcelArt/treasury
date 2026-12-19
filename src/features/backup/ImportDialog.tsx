import { useEffect, useId, useRef, useState } from 'react'
import type { ComponentType } from 'react'
import { AlertCircleIcon, AlertTriangleIcon, ArrowLeftRightIcon, UploadIcon } from 'lucide-react'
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
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '#/components/ui/alert-dialog'
import { Button } from '#/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'

const SHOWN_ISSUES = 5
const REPORT_TOAST_MS = 6000

type IconComp = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>

type Step =
  | { kind: 'reading' }
  | { kind: 'invalid'; issues: BackupIssue[] }
  | { kind: 'unreadable' }
  | { kind: 'choose'; backup: ParsedBackup }
  | { kind: 'confirm-replace'; backup: ParsedBackup; removes: { wallets: number; entries: number; goldHoldings: number } }

/** "Imported: 2 wallets added, 148 entries added, and 3 entries updated." */
export function importReportMessage(report: ImportReport, m: Messages, intlLocale: string): string {
  const parts: Array<[number, (n: number) => string]> = [
    [report.wallets.added, m.backup.walletsAdded],
    [report.entries.added, m.backup.entriesAdded],
    [report.goldHoldings.added, m.backup.goldHoldingsAdded],
    [report.wallets.updated, m.backup.walletsUpdated],
    [report.entries.updated, m.backup.entriesUpdated],
    [report.goldHoldings.updated, m.backup.goldHoldingsUpdated],
    [report.wallets.removed, m.backup.walletsRemoved],
    [report.entries.removed, m.backup.entriesRemoved],
    [report.goldHoldings.removed, m.backup.goldHoldingsRemoved],
  ]
  const texts = parts.filter(([n]) => n > 0).map(([n, text]) => text(n))
  if (texts.length === 0) return m.backup.nothingChanged
  return m.backup.imported(new Intl.ListFormat(intlLocale, { type: 'conjunction' }).format(texts))
}

/**
 * Imports a chosen backup file in steps: parse it (listing up to five problems
 * on invalid files), preview it with Merge / Replace choices, confirm Replace
 * in an `AlertDialog`, then toast the report and trigger a sync.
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
        removes: {
          wallets: report.wallets.removed,
          entries: report.entries.removed,
          goldHoldings: report.goldHoldings.removed,
        },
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
      <AlertDialog
        open
        onOpenChange={(open) => {
          if (!open) back()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{m.backup.replaceTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {m.backup.replaceBody(step.removes.wallets, step.removes.entries, step.removes.goldHoldings)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{m.common.cancel}</AlertDialogCancel>
            <Button type="button" variant="destructive" onClick={() => void run('replace', step.backup)}>
              {importing ? m.backup.importing : m.backup.replace}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    )
  }

  const backup = step.kind === 'choose' ? step.backup : null
  let summary: string | null = step.kind === 'reading' ? m.backup.reading : null
  if (backup) {
    summary = m.backup.fileSummary(
      backup.snapshot.wallets.filter((w) => !w.deleted).length,
      backup.snapshot.entries.filter((e) => !e.deleted).length,
      backup.snapshot.goldHoldings.filter((h) => !h.deleted).length,
    )
    if (backup.savedAt) {
      const date = new Intl.DateTimeFormat(intlLocale, { dateStyle: 'long' }).format(new Date(backup.savedAt))
      summary += `, ${m.backup.savedOn(date)}`
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto p-4 sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>{m.backup.importTitle}</DialogTitle>
          <DialogDescription className="sr-only">{m.backup.importTitle}</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2.5">
          <UploadIcon className="size-4 flex-none text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-sm font-medium break-all text-foreground">{file.name}</span>
            {summary && (
              <span className="block text-xs text-muted-foreground" role={step.kind === 'reading' ? 'status' : undefined}>
                {summary}
              </span>
            )}
          </span>
        </div>

        {(step.kind === 'invalid' || step.kind === 'unreadable') && (
          <IssueList issues={step.kind === 'invalid' ? step.issues : []} m={m} />
        )}

        {backup && (
          <div role="group" aria-labelledby={howId} className="flex flex-col gap-2">
            <h3 id={howId} className="text-xs font-semibold text-muted-foreground">
              {m.backup.how}
            </h3>
            <Choice
              icon={ArrowLeftRightIcon}
              title={m.backup.merge}
              hint={m.backup.mergeHint}
              onClick={() => void run('merge', backup)}
            />
            <Choice
              icon={AlertTriangleIcon}
              title={m.backup.replace}
              hint={m.backup.replaceHint}
              onClick={() => void askReplace(backup)}
              danger
            />
          </div>
        )}

        {importing && (
          <p role="status" className="text-sm text-muted-foreground">
            {m.backup.importing}
          </p>
        )}
        {failed && (
          <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-destructive">
            <AlertCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{m.backup.importFailed}</span>
          </p>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={close}>
            {backup ? m.common.cancel : m.common.close}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function IssueList({ issues, m }: { issues: BackupIssue[]; m: Messages }) {
  const shown = issues.slice(0, SHOWN_ISSUES)
  const more = issues.length - shown.length
  return (
    <div role="alert" className="flex flex-col gap-1.5 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
      <p className="flex items-start gap-2 text-sm font-semibold text-destructive">
        <AlertCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>{issues.length === 0 ? m.backup.unreadable : m.backup.invalidTitle}</span>
      </p>
      <p className="text-xs text-muted-foreground">{m.backup.invalidBody}</p>
      {shown.length > 0 && (
        <ul className="mt-1 flex list-disc flex-col gap-1 pl-5 text-xs leading-relaxed break-words text-foreground">
          {shown.map((issue, i) => (
            <li key={i}>{describeIssue(issue, m)}</li>
          ))}
        </ul>
      )}
      {more > 0 && <p className="text-xs text-muted-foreground">{m.backup.moreIssues(more)}</p>}
    </div>
  )
}

function Choice({
  icon: ChoiceIcon,
  title,
  hint,
  onClick,
  danger = false,
}: {
  icon: IconComp
  title: string
  hint: string
  onClick: () => void
  danger?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-start gap-3 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:bg-accent/50"
    >
      <ChoiceIcon
        className={`mt-0.5 size-4 flex-none ${danger ? 'text-destructive' : 'text-muted-foreground'}`}
        aria-hidden
      />
      <span className="min-w-0">
        <span className={`block text-sm font-semibold ${danger ? 'text-destructive' : 'text-foreground'}`}>{title}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{hint}</span>
      </span>
    </button>
  )
}
