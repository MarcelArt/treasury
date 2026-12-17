import { useContext } from 'react'
import { AlertTriangle, Cloud, RefreshCw } from 'lucide-react'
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
      glyph = <Cloud className="size-3.5 flex-none" aria-hidden="true" />
      text = pending > 0 ? m.sync.offlineWaiting(pending) : m.sync.offline
      break
    case 'reconnect':
      glyph = <Cloud className="size-3.5 flex-none" aria-hidden="true" />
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
        compact ? 'min-h-7 gap-1.5 text-xs' : 'min-h-8 gap-[7px] text-[13px]',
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
 * tablets/desktops. Without a valid token it is a small Reconnect Drive button,
 * the only way the app opens the Google popup after sign-in. Renders nothing
 * outside a `SyncProvider`.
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

  if (view === 'reconnect') {
    const labelClass =
      collapseLabel === 'always'
        ? 'sr-only'
        : collapseLabel === 'below-lg'
          ? 'sr-only lg:not-sr-only'
          : undefined

    const button = (
      <button
        type="button"
        onClick={() => void sync.syncNow()}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-primary font-semibold whitespace-nowrap text-primary-foreground transition-opacity hover:opacity-90',
          collapseLabel === 'always'
            ? 'size-8 p-0'
            : collapseLabel === 'below-lg'
              ? 'size-8 p-0 lg:h-7 lg:w-auto lg:px-2.5 lg:text-xs'
              : compact
                ? 'h-7 px-2.5 text-xs'
                : 'min-h-8 px-3 text-[13px]',
        )}
      >
        <Cloud className="size-3.5 flex-none" aria-hidden="true" />
        <span className={labelClass}>{m.sync.reconnect}</span>
      </button>
    )

    if (collapseLabel === 'never') return button

    return (
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent side="right" className={collapseLabel === 'below-lg' ? 'lg:hidden' : undefined}>
          {m.sync.reconnect}
        </TooltipContent>
      </Tooltip>
    )
  }

  return <SyncStatus sync={sync} view={view} compact={compact} collapseLabel={collapseLabel} />
}
