import { useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { useLedger } from '#/lib/db/ledger-context'
import { useServices } from '#/lib/services'
import { exportEntriesCsv } from '#/lib/backup/csv-backup'
import { backupFileName, saveTextFile } from '#/lib/backup/download'
import { exportLedgerJson } from '#/lib/backup/json-backup'
import { toast } from '#/features/feedback/toast-store'
import { SettingsSection } from '#/features/settings/SettingsSection'
import { Icon } from '#/features/ui/Icon'
import type { IconName } from '#/features/ui/Icon'
import { ImportDialog } from './ImportDialog'

const ACCEPT = '.json,.csv,application/json,text/csv'

/**
 * Settings › Backup: export the whole ledger as JSON or its entries as CSV,
 * or import either. Importing opens `ImportDialog` with the chosen file.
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
    <SettingsSection id={id} title={m.backup.title}>
      <div className="plate mx-4 rounded-plate md:mx-6 md:max-w-[480px]">
        <Item icon="arrowDown" title={m.backup.exportJson} hint={m.backup.exportJsonHint} onClick={() => exportAs('json')} />
        <Item
          icon="arrowDown"
          title={m.backup.exportCsv}
          hint={m.backup.exportCsvHint}
          onClick={() => exportAs('csv')}
          divider
        />
        <Item
          icon="arrowUp"
          title={m.backup.importBackup}
          titleId={importTitleId}
          hint={m.backup.importHint}
          onClick={() => input.current?.click()}
          trailing={<Icon name="chevRight" size={18} className="text-fg-muted" />}
          hasPopup
          divider
        />
      </div>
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
      <p className="mx-5 mt-2 text-[13px] text-fg-muted md:mx-6 md:max-w-[480px]">{m.backup.csvNote}</p>
      {file && <ImportDialog file={file} onClose={() => setFile(null)} />}
    </SettingsSection>
  )
}

function Item({
  icon,
  title,
  titleId,
  hint,
  onClick,
  trailing,
  hasPopup = false,
  divider = false,
}: {
  icon: IconName
  title: string
  titleId?: string
  hint: string
  onClick: () => void
  trailing?: ReactNode
  hasPopup?: boolean
  /** The hairline above every item but the first. */
  divider?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup={hasPopup ? 'dialog' : undefined}
      className={`relative flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left first:rounded-t-plate last:rounded-b-plate active:bg-slot ${
        divider ? 'before:absolute before:top-0 before:right-0 before:left-4 before:h-px before:bg-border' : ''
      }`}
    >
      <Icon name={icon} size={20} />
      <span className="min-w-0 flex-1">
        <span id={titleId} className="block text-[15px] font-semibold">
          {title}
        </span>
        <span className="mt-px block text-[13px] text-fg-muted">{hint}</span>
      </span>
      {trailing}
    </button>
  )
}
