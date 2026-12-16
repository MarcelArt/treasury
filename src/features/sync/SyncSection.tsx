import { useId } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { SettingsSection } from '#/features/settings/SettingsSection'
import { Icon } from '#/features/ui/Icon'
import { SyncStatus, syncView } from './SyncIndicator'
import type { SyncView } from './SyncIndicator'
import { useSync } from './SyncProvider'
import { formatAgo, useNow } from './relative-time'

const KEY = 'key inline-flex min-h-12 items-center gap-2 rounded-[24px] px-[18px] text-[15px] font-semibold'

/**
 * Settings › Sync, the indicator's full form: the status line, what it means,
 * the one action that helps, and where the Drive copy lives.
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
  // The synced line already says when; elsewhere it tells how old the Drive copy is.
  const showLastSynced = lastSyncedAt !== null && view !== 'synced' && view !== 'syncing'
  const syncNow = () => void sync.syncNow()

  let action = null
  if (view === 'reconnect') {
    action = (
      <button
        type="button"
        onClick={syncNow}
        className="commit mt-1 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-pill text-base font-bold"
      >
        <Icon name="cloud" size={20} />
        {m.sync.reconnect}
      </button>
    )
  } else if (view === 'rate-limited' || view === 'remote-format' || view === 'failed') {
    action = (
      <button type="button" onClick={syncNow} className={`${KEY} mt-1`}>
        <Icon name="history" size={18} />
        {m.sync.retry}
      </button>
    )
  } else if (view !== 'offline' && view !== 'syncing') {
    action = (
      <button type="button" onClick={syncNow} className={`${KEY} mt-1`}>
        <Icon name="history" size={18} />
        {m.sync.syncNow}
      </button>
    )
  }

  return (
    <SettingsSection id={id} title={m.sync.title}>
      <div className="plate mx-4 rounded-plate md:mx-6 md:max-w-[480px]">
        <div className="flex flex-col items-start gap-1.5 px-4 pt-2 pb-3.5">
          <SyncStatus sync={sync} view={view} />
          <p className="text-[15px] leading-[1.45]">{body[view]}</p>
          {showLastSynced && (
            <p className="text-[13px] text-fg-muted">
              {m.sync.lastSynced(formatAgo(lastSyncedAt, now, intlLocale, 'long') ?? m.sync.justNow)}
            </p>
          )}
          {action}
        </div>
        <div className="relative flex min-h-14 flex-col justify-center px-4 py-2.5 before:absolute before:top-0 before:right-0 before:left-4 before:h-px before:bg-border">
          <span className="text-[15px] font-semibold">{m.sync.storedIn}</span>
          <span className="mt-px text-[13px] break-words text-fg-muted">{m.sync.drivePath}</span>
        </div>
      </div>
    </SettingsSection>
  )
}
