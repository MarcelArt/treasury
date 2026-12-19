import { useId } from 'react'
import { CloudSyncIcon, RefreshCwIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { SettingsSection } from '#/features/settings/SettingsSection'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { Separator } from '#/components/ui/separator'
import { SyncStatus, syncView } from './SyncIndicator'
import type { SyncView } from './SyncIndicator'
import { useSync } from './SyncProvider'
import { formatAgo, useNow } from './relative-time'

/**
 * Settings › Sync: the status line, explanation, action button, and Drive path.
 */
export function SyncSection() {
  const { m, intlLocale } = useI18n()
  const sync = useSync()
  const now = useNow()
  const id = useId()
  const view = syncView(sync)
  const { lastSyncedAt } = sync.state

  const body: Record<SyncView, string> = {
    syncing: m.sync.syncingBody,
    synced: m.sync.syncedBody,
    never: m.sync.notSyncedBody,
    waiting: m.sync.waitingBody,
    offline: m.sync.offlineBody,
    reconnect: m.sync.reconnectBody,
    'rate-limited': m.sync.rateLimitedBody,
    'remote-format': m.sync.remoteFormatBody,
    failed: m.sync.failedBody,
  }
  const showLastSynced = lastSyncedAt !== null && view !== 'synced' && view !== 'syncing'
  const syncNow = () => void sync.syncNow()

  let action = null
  if (view === 'reconnect') {
    action = (
      <Button type="button" size="sm" className="self-start sm:self-center" onClick={syncNow}>
        <CloudSyncIcon data-icon="inline-start" aria-hidden="true" />
        {m.sync.syncNow}
      </Button>
    )
  } else if (view === 'rate-limited' || view === 'remote-format' || view === 'failed') {
    action = (
      <Button type="button" variant="outline" size="sm" className="self-start sm:self-center" onClick={syncNow}>
        <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
        {m.sync.retry}
      </Button>
    )
  } else if (view !== 'offline' && view !== 'syncing') {
    action = (
      <Button type="button" variant="outline" size="sm" className="self-start sm:self-center" onClick={syncNow}>
        <CloudSyncIcon data-icon="inline-start" aria-hidden="true" />
        {m.sync.syncNow}
      </Button>
    )
  }

  return (
    <SettingsSection id={id} title={m.sync.title}>
      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-col gap-2.5 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
            <SyncStatus sync={sync} view={view} />
            <p className="text-sm leading-relaxed text-foreground">{body[view]}</p>
            {showLastSynced && (
              <p className="text-xs text-muted-foreground">
                {m.sync.lastSynced(formatAgo(lastSyncedAt, now, intlLocale, 'long') ?? m.sync.justNow)}
              </p>
            )}
          </div>
          {action && <div className="flex flex-none">{action}</div>}
        </div>
        <Separator />
        <div className="flex flex-col justify-center gap-0.5 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <span className="shrink-0 text-sm font-medium text-foreground">{m.sync.storedIn}</span>
          <span className="text-xs break-words text-muted-foreground sm:text-right">{m.sync.drivePath}</span>
        </div>
      </Card>
    </SettingsSection>
  )
}
