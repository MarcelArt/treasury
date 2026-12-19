import { useId, useRef, useState } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { ChevronRightIcon, DownloadIcon, UploadIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { useLedger } from '#/lib/db/ledger-context'
import { useServices } from '#/lib/services'
import { exportEntriesCsv } from '#/lib/backup/csv-backup'
import { backupFileName, saveTextFile } from '#/lib/backup/download'
import { exportLedgerJson } from '#/lib/backup/json-backup'
import { toast } from '#/features/feedback/toast-store'
import { SettingsSection } from '#/features/settings/SettingsSection'
import { Card } from '#/components/ui/card'
import { Separator } from '#/components/ui/separator'
import { ImportDialog } from './ImportDialog'

const ACCEPT = '.json,.csv,application/json,text/csv'
type RowIcon = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>

/**
 * Settings › Backup: export the whole ledger as JSON or its entries as CSV,
 * or import either via `ImportDialog`.
 */
export function BackupSection() {
  const { m } = useI18n()
  const { repo } = useLedger()
  const services = useServices()
  const id = useId()
  const importTitleId = useId()
  const input = useRef<HTMLInputElement>(null)
  const exporting = useRef(false)
  const [file, setFile] = useState<File | null>(null)

  async function exportAs(format: 'json' | 'csv') {
    if (exporting.current) return
    exporting.current = true
    try {
      const at = new Date(services.now())
      const snapshot = await repo.snapshot()
      const name = backupFileName(format, at)
      if (format === 'json') await saveTextFile(name, exportLedgerJson(snapshot, at.toISOString()), 'application/json')
      else await saveTextFile(name, exportEntriesCsv(snapshot), 'text/csv;charset=utf-8')
    } catch {
      toast.show({ message: m.backup.exportFailed })
    } finally {
      exporting.current = false
    }
  }

  return (
    <SettingsSection id={id} anchor="backup" title={m.backup.title}>
      <Card className="gap-0 overflow-hidden py-0">
        <Item
          icon={DownloadIcon}
          title={m.backup.exportJson}
          hint={m.backup.exportJsonHint}
          onClick={() => void exportAs('json')}
        />
        <Separator />
        <Item
          icon={DownloadIcon}
          title={m.backup.exportCsv}
          hint={m.backup.exportCsvHint}
          onClick={() => void exportAs('csv')}
        />
        <Separator />
        <Item
          icon={UploadIcon}
          title={m.backup.importBackup}
          titleId={importTitleId}
          hint={m.backup.importHint}
          onClick={() => input.current?.click()}
          trailing={
            <ChevronRightIcon
              className="size-4 flex-none text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
              aria-hidden="true"
            />
          }
          hasPopup
        />
      </Card>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        hidden
        aria-labelledby={importTitleId}
        onChange={(event) => {
          const chosen = event.target.files?.[0]
          // Cleared, so choosing the same file again still fires `change`.
          event.target.value = ''
          if (chosen) setFile(chosen)
        }}
      />
      <p className="text-xs text-muted-foreground">{m.backup.csvNote}</p>
      {file && <ImportDialog file={file} onClose={() => setFile(null)} />}
    </SettingsSection>
  )
}

function Item({
  icon: ItemIcon,
  title,
  titleId,
  hint,
  onClick,
  trailing,
  hasPopup = false,
}: {
  icon: RowIcon
  title: string
  titleId?: string
  hint: string
  onClick: () => void
  trailing?: ReactNode
  hasPopup?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup={hasPopup ? 'dialog' : undefined}
      className="group flex min-h-12 w-full cursor-pointer items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/50 md:min-h-11"
    >
      <ItemIcon className="size-4 flex-none text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1">
        <span id={titleId} className="block text-sm font-medium text-foreground">
          {title}
        </span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span>
      </span>
      {trailing}
    </button>
  )
}
