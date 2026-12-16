import { useContext } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { Icon } from '#/features/ui/Icon'
import { SyncContext } from './SyncProvider'
import type { SyncApi } from './SyncProvider'
import { formatAgo, useNow } from './relative-time'

/** Every state the indicator and the Settings section can show (DESIGN.md "SyncIndicator"). */
export type SyncView =
  | 'syncing'
  | 'synced'
  | 'never'
  | 'waiting'
  | 'offline'
  | 'reconnect'
  | 'rate-limited'
  | 'remote-format'
  | 'failed'

export function syncView({ state, pending }: Pick<SyncApi, 'state' | 'pending'>): SyncView {
  switch (state.phase) {
    case 'syncing':
      return 'syncing'
    case 'offline':
      return 'offline'
    case 'needs-reconnect':
      return 'reconnect'
    case 'error':
      return state.error === 'rate-limited' ? 'rate-limited' : state.error === 'remote-format' ? 'remote-format' : 'failed'
    case 'idle':
      return pending > 0 ? 'waiting' : state.lastSyncedAt ? 'synced' : 'never'
  }
}

const IS_ERROR: ReadonlySet<SyncView> = new Set(['rate-limited', 'remote-format', 'failed'])

/**
 * The compact status line: a glyph and 13px text. In Settings `reconnect`
 * reads "Reconnect needed", since the full-width key sits below it.
 */
export function SyncStatus({ sync, view }: { sync: Pick<SyncApi, 'state' | 'pending'>; view: SyncView }) {
  const { m, intlLocale } = useI18n()
  const now = useNow()
  const { state, pending } = sync

  let glyph
  let text: string
  switch (view) {
    case 'syncing':
      glyph = <Icon name="history" size={16} strokeWidth={2} className="motion-safe:animate-spin" />
      text = m.sync.syncing
      break
    case 'synced':
      glyph = <Dot />
      text = m.sync.synced(formatAgo(state.lastSyncedAt ?? '', now, intlLocale, 'short') ?? m.sync.justNow)
      break
    case 'never':
      glyph = <Dot hollow />
      text = m.sync.notSynced
      break
    case 'waiting':
      glyph = <Dot hollow />
      text = m.sync.waiting(pending)
      break
    case 'offline':
      glyph = <Icon name="cloud" size={16} />
      text = pending > 0 ? m.sync.offlineWaiting(pending) : m.sync.offline
      break
    case 'reconnect':
      glyph = <Icon name="cloud" size={16} />
      text = m.sync.reconnectNeeded
      break
    case 'rate-limited':
      glyph = <Icon name="alert" size={16} strokeWidth={2} />
      text = m.sync.rateLimited
      break
    case 'remote-format':
      glyph = <Icon name="alert" size={16} strokeWidth={2} />
      text = m.sync.remoteFormat
      break
    case 'failed':
      glyph = <Icon name="alert" size={16} strokeWidth={2} />
      text = m.sync.failed
      break
  }

  return (
    <span
      role="status"
      className={`inline-flex min-h-8 items-center gap-[7px] text-[13px] whitespace-nowrap ${
        IS_ERROR.has(view) ? 'font-semibold text-expense' : 'font-medium text-fg-muted'
      }`}
    >
      {glyph}
      {text}
    </span>
  )
}

function Dot({ hollow = false }: { hollow?: boolean }) {
  return (
    <i
      aria-hidden="true"
      className={`block size-2 flex-none rounded-full ${
        hollow ? 'shadow-[inset_0_0_0_1.5px_var(--color-fg-muted)]' : 'bg-income shadow-[inset_0_0_0_1px_oklch(0_0_0/.12)]'
      }`}
    />
  )
}

/**
 * The compact indicator: in the header on phones, in the side-nav footer on
 * tablets. Without a valid token it is a small Reconnect Drive key, the only
 * way the app opens the Google popup after sign-in. Renders nothing outside a
 * `SyncProvider`.
 */
export function SyncIndicator() {
  const { m } = useI18n()
  const sync = useContext(SyncContext)
  if (!sync) return null
  const view = syncView(sync)

  if (view === 'reconnect') {
    return (
      <button
        type="button"
        onClick={() => void sync.syncNow()}
        className="key relative inline-flex min-h-9 items-center gap-1.5 rounded-[18px] px-3 text-[13px] font-bold whitespace-nowrap after:absolute after:inset-x-0 after:-inset-y-1 after:content-['']"
      >
        <Icon name="cloud" size={16} />
        {m.sync.reconnect}
      </button>
    )
  }
  return <SyncStatus sync={sync} view={view} />
}
