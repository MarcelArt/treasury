import { useContext } from 'react'
import { AlertTriangle, CloudOff, CloudSync, RefreshCw } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '#/components/ui/tooltip'
import { useI18n } from '#/lib/i18n/i18n'
import { cn } from '#/lib/utils'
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

export function isSyncError(view: SyncView): boolean {
  return IS_ERROR.has(view)
}

/** The one-line status for a view, e.g. "Synced · 5 min ago" or "2 changes waiting". */
export function useSyncText({ state, pending }: Pick<SyncApi, 'state' | 'pending'>, view: SyncView): string {
  const { m, intlLocale } = useI18n()
  const now = useNow()
  switch (view) {
    case 'syncing':
      return m.sync.syncing
    case 'synced':
      return m.sync.synced(formatAgo(state.lastSyncedAt ?? '', now, intlLocale, 'short') ?? m.sync.justNow)
    case 'never':
      return m.sync.notSynced
    case 'waiting':
      return m.sync.waiting(pending)
    case 'offline':
      return pending > 0 ? m.sync.offlineWaiting(pending) : m.sync.offline
    case 'reconnect':
      return m.sync.reconnectNeeded
    case 'rate-limited':
      return m.sync.rateLimited
    case 'remote-format':
      return m.sync.remoteFormat
    case 'failed':
      return m.sync.failed
  }
}

function syncGlyph(view: SyncView) {
  if (view === 'syncing') return <RefreshCw className="size-3.5 flex-none motion-safe:animate-spin" aria-hidden="true" />
  if (view === 'offline') return <CloudOff className="size-3.5 flex-none" aria-hidden="true" />
  if (IS_ERROR.has(view)) return <AlertTriangle className="size-3.5 flex-none" aria-hidden="true" />
  return <Dot hollow={view !== 'synced'} />
}

export type SyncLabelCollapse = 'never' | 'below-lg' | 'always'

/**
 * The compact status line: a glyph and 13px text. In Settings `reconnect`
 * reads "Reconnect needed", since the full-width key sits below it.
 */
export function SyncStatus({
  sync,
  view,
  compact = false,
  collapseLabel = 'never',
}: {
  sync: Pick<SyncApi, 'state' | 'pending'>
  view: SyncView
  compact?: boolean
  collapseLabel?: SyncLabelCollapse
}) {
  const text = useSyncText(sync, view)
  const glyph = syncGlyph(view)

  const labelClass =
    collapseLabel === 'always'
      ? 'sr-only'
      : collapseLabel === 'below-lg'
        ? 'sr-only lg:not-sr-only lg:truncate'
        : 'truncate'

  const status = (
    <span
      role="status"
      className={cn(
        'inline-flex min-w-0 items-center whitespace-nowrap',
        compact ? 'min-h-8 gap-1.5 text-xs' : 'min-h-8 gap-[7px] text-[14px]',
        IS_ERROR.has(view) ? 'font-semibold text-expense' : 'font-medium text-muted-foreground',
      )}
    >
      {glyph}
      {collapseLabel === 'never' ? text : <span className={labelClass}>{text}</span>}
    </span>
  )

  if (collapseLabel === 'never') return status

  return (
    <Tooltip>
      <TooltipTrigger asChild>{status}</TooltipTrigger>
      <TooltipContent side="right" className={collapseLabel === 'below-lg' ? 'lg:hidden' : undefined}>
        {text}
      </TooltipContent>
    </Tooltip>
  )
}

function Dot({ hollow = false }: { hollow?: boolean }) {
  return (
    <i
      aria-hidden="true"
      className={cn(
        'block size-2 flex-none rounded-full',
        hollow ? 'shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]' : 'bg-income',
      )}
    />
  )
}

/**
 * The compact indicator in the side rail's footer. It always offers Sync now.
 * Without a valid token that is the mustard button, which first reconnects to
 * Drive (the only way the app opens the Google popup after sign-in) and then
 * syncs; otherwise it is the status line plus a small Sync now icon button.
 * Phones have the bottom bar's `SyncKey` instead. Renders nothing outside a
 * `SyncProvider`.
 */
export function SyncIndicator({
  compact = false,
  collapseLabel = 'never',
}: {
  compact?: boolean
  collapseLabel?: SyncLabelCollapse
}) {
  const { m } = useI18n()
  const sync = useContext(SyncContext)
  if (!sync) return null
  const view = syncView(sync)
  const syncNow = () => void sync.syncNow()

  if (view === 'reconnect') {
    const iconOnly = collapseLabel === 'always'
    const button = (
      <button
        type="button"
        onClick={syncNow}
        className={cn(
          'touch-hit inline-flex flex-none items-center justify-center gap-1.5 rounded-md bg-primary font-semibold whitespace-nowrap text-primary-foreground transition-colors hover:bg-primary/90',
          iconOnly
            ? 'size-9 p-0'
            : collapseLabel === 'below-lg'
              ? 'size-9 p-0 lg:h-8 lg:w-auto lg:px-3 lg:text-xs'
              : compact
                ? 'h-8 px-3 text-xs'
                : 'h-9 px-3.5 text-[14px]',
        )}
      >
        <CloudSync className="size-4 flex-none" aria-hidden="true" />
        <span className={iconOnly ? 'sr-only' : collapseLabel === 'below-lg' ? 'sr-only lg:not-sr-only' : undefined}>
          {m.sync.syncNow}
        </span>
      </button>
    )

    if (collapseLabel === 'never') return button

    return (
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent side="right" className={collapseLabel === 'below-lg' ? 'lg:hidden' : undefined}>
          {m.sync.syncNow}
        </TooltipContent>
      </Tooltip>
    )
  }

  const canSync = view !== 'offline' && view !== 'syncing'

  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      <SyncStatus sync={sync} view={view} compact={compact} collapseLabel={collapseLabel} />
      {canSync && (
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={syncNow}
              aria-label={m.sync.syncNow}
              className="touch-hit inline-flex size-8 flex-none items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <CloudSync className="size-[18px]" aria-hidden="true" />
            </button>
          </TooltipTrigger>
          <TooltipContent side={collapseLabel === 'never' ? 'bottom' : 'right'}>{m.sync.syncNow}</TooltipContent>
        </Tooltip>
      )}
    </span>
  )
}
