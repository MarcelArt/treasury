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
  const { m, intlLocale } = useI18n()
  const now = useNow()
  const { state, pending } = sync

  let glyph
  let text: string
  switch (view) {
    case 'syncing':
      glyph = <RefreshCw className="size-3.5 flex-none motion-safe:animate-spin" aria-hidden="true" />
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
      glyph = <CloudOff className="size-3.5 flex-none" aria-hidden="true" />
      text = pending > 0 ? m.sync.offlineWaiting(pending) : m.sync.offline
      break
    case 'reconnect':
      glyph = <Dot hollow />
      text = m.sync.reconnectNeeded
      break
    case 'rate-limited':
      glyph = <AlertTriangle className="size-3.5 flex-none" aria-hidden="true" />
      text = m.sync.rateLimited
      break
    case 'remote-format':
      glyph = <AlertTriangle className="size-3.5 flex-none" aria-hidden="true" />
      text = m.sync.remoteFormat
      break
    case 'failed':
      glyph = <AlertTriangle className="size-3.5 flex-none" aria-hidden="true" />
      text = m.sync.failed
      break
  }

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
 * The compact indicator: in the header on phones, in the side-nav footer on
 * tablets/desktops. It always offers Sync now. Without a valid token that is
 * the mustard button, which first reconnects to Drive (the only way the app
 * opens the Google popup after sign-in) and then syncs; otherwise it is the
 * status line plus a small Sync now icon button. `onlyWhenNeeded` renders the
 * button only while Drive is not connected, for crowded headers. Renders
 * nothing outside a `SyncProvider`.
 */
export function SyncIndicator({
  compact = false,
  collapseLabel = 'never',
  onlyWhenNeeded = false,
}: {
  compact?: boolean
  collapseLabel?: SyncLabelCollapse
  onlyWhenNeeded?: boolean
}) {
  const { m } = useI18n()
  const sync = useContext(SyncContext)
  if (!sync) return null
  const view = syncView(sync)
  const syncNow = () => void sync.syncNow()

  if (view === 'reconnect') {
    const iconOnly = onlyWhenNeeded || collapseLabel === 'always'
    const labelClass = iconOnly ? 'sr-only' : collapseLabel === 'below-lg' ? 'sr-only lg:not-sr-only' : undefined

    // Beside a screen's own mustard action (Add entry, Add gold) it stays outlined, so the
    // commit action keeps the only mustard fill; the dot says Drive needs this tap.
    const button = onlyWhenNeeded ? (
      <button
        type="button"
        onClick={syncNow}
        className="touch-hit inline-flex size-8 flex-none items-center justify-center rounded-md border border-input bg-card text-foreground transition-colors hover:bg-accent"
      >
        <CloudSync className="size-[18px]" aria-hidden="true" />
        <span aria-hidden="true" className="absolute top-1 right-1 size-2 rounded-full bg-primary ring-2 ring-card" />
        <span className="sr-only">{m.sync.syncNow}</span>
      </button>
    ) : (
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
        <span className={labelClass}>{m.sync.syncNow}</span>
      </button>
    )

    if (collapseLabel === 'never' && !onlyWhenNeeded) return button

    return (
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent
          side={onlyWhenNeeded ? 'bottom' : 'right'}
          className={collapseLabel === 'below-lg' ? 'lg:hidden' : undefined}
        >
          {m.sync.syncNow}
        </TooltipContent>
      </Tooltip>
    )
  }

  if (onlyWhenNeeded) return null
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
