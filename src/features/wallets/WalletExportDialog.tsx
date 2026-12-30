import { useId, useMemo, useRef, useState } from 'react'
import { AlertCircleIcon, DownloadIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { saveFile } from '#/lib/backup/download'
import { createXlsx, walletXlsxFileName, walletXlsxRows } from '#/lib/export/wallet-xlsx'
import { computeWalletLedger } from '#/lib/ledger/accounting'
import type { Entry, Wallet } from '#/lib/ledger/types'
import { DatePresetSwitch } from '#/features/history/DatePresetSwitch'
import { dateRangePresets, matchingDatePreset } from '#/features/history/history-filters'
import { useIsTablet } from '#/features/shell/use-is-tablet'
import { Button } from '#/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '#/components/ui/drawer'
import { Field, FieldLabel } from '#/components/ui/field'
import { Input } from '#/components/ui/input'

/**
 * Exports one wallet's entries in a date range (this month at first) as an
 * Excel file, oldest first, in a Dialog (`>= 768px`) or bottom Drawer
 * (`< 768px`). The filters on the ledger behind it don't apply. Closes itself
 * once the file is handed over.
 */
export function WalletExportDialog({
  wallet,
  entries,
  today,
  onClose,
}: {
  wallet: Wallet
  entries: readonly Entry[]
  /** The local day, "YYYY-MM-DD". */
  today: string
  onClose: () => void
}) {
  const { m, language } = useI18n()
  const isTablet = useIsTablet()
  const fromId = useId()
  const toId = useId()
  const statusId = useId()
  const presets = useMemo(() => dateRangePresets(today), [today])
  const [range, setRange] = useState(presets.thisMonth)
  const [failed, setFailed] = useState(false)
  const [exporting, setExporting] = useState(false)
  const busy = useRef(false)

  const { from, to } = range
  const activePreset = matchingDatePreset(from, to, presets)
  // A cleared date input reads as ''.
  const validRange = from !== '' && to !== '' && from <= to
  const ledger = useMemo(
    () => (validRange ? computeWalletLedger(entries, wallet.id, { from, to, sort: 'asc' }) : null),
    [entries, wallet.id, from, to, validRange],
  )
  const count = ledger?.rows.length ?? 0

  async function exportXlsx() {
    if (busy.current || !ledger || count === 0) return
    busy.current = true
    setExporting(true)
    setFailed(false)
    try {
      const blob = await createXlsx(walletXlsxRows(ledger, { currency: wallet.currency, from, language, m }), m.wallets.entries)
      await saveFile(walletXlsxFileName(wallet.name, from, to), blob)
      onClose()
    } catch {
      setFailed(true)
    } finally {
      busy.current = false
      setExporting(false)
    }
  }

  const title = m.wallets.export.title
  const description = m.wallets.export.description(wallet.name)

  const body = (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void exportXlsx()
      }}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-3">
        <DatePresetSwitch value={activePreset} onChange={(key) => key && setRange(presets[key])} />
        <div className="grid grid-cols-2 gap-2">
          <Field>
            <FieldLabel htmlFor={fromId}>{m.history.fromDate}</FieldLabel>
            <Input
              id={fromId}
              type="date"
              value={from}
              max={to}
              aria-invalid={!validRange}
              aria-describedby={statusId}
              onChange={(e) => setRange({ from: e.target.value, to })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={toId}>{m.history.toDate}</FieldLabel>
            <Input
              id={toId}
              type="date"
              value={to}
              min={from}
              aria-invalid={!validRange}
              aria-describedby={statusId}
              onChange={(e) => setRange({ from, to: e.target.value })}
            />
          </Field>
        </div>
        <p id={statusId} role="status" className="text-sm text-muted-foreground">
          {!validRange
            ? m.wallets.export.invalidRange
            : count === 0
              ? m.wallets.export.empty
              : m.history.entryCount(count)}
        </p>
      </div>

      {failed && (
        <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-destructive">
          <AlertCircleIcon className="size-4 shrink-0" aria-hidden="true" />
          {m.wallets.export.failed}
        </p>
      )}

      <div className="flex items-center justify-end gap-2 pt-1">
        <Button type="button" variant="outline" onClick={onClose}>
          {m.common.cancel}
        </Button>
        <Button type="submit" disabled={exporting || count === 0}>
          <DownloadIcon data-icon="inline-start" />
          {m.wallets.export.action}
        </Button>
      </div>
    </form>
  )

  const onOpenChange = (open: boolean) => {
    if (!open) onClose()
  }

  if (isTablet) {
    return (
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto p-4 sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className="break-words">{description}</DialogDescription>
          </DialogHeader>
          {body}
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Drawer open onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
          <DrawerDescription className="break-words">{description}</DrawerDescription>
        </DrawerHeader>
        <div className="overflow-y-auto px-4 pt-1 pb-[calc(16px+var(--sa-bottom))]">{body}</div>
      </DrawerContent>
    </Drawer>
  )
}
