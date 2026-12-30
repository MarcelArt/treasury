import { useContext, useEffect, useId, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { CloudOff, CloudSync, RefreshCw } from 'lucide-react'
import { toast } from '#/features/feedback/toast-store'
import { useI18n } from '#/lib/i18n/i18n'
import { cn } from '#/lib/utils'
import { isSyncError, syncView, useSyncText } from './SyncIndicator'
import { SyncContext } from './SyncProvider'
import type { SyncApi } from './SyncProvider'

/**
 * The bottom bar's middle key: Sync now, one tap from every phone screen. It
 * reconnects to Drive first when the token has run out. A dot marks work for
 * it to do (changes waiting, Drive not connected, or an error); the full
 * status is announced and listed in Settings. The bar keeps an empty middle
 * outside a `SyncProvider`.
 */
export function SyncKey() {
  const sync = useContext(SyncContext)
  return sync ? <Key sync={sync} /> : <span />
}

function Key({ sync }: { sync: SyncApi }) {
  const { m } = useI18n()
  const navigate = useNavigate()
  const statusId = useId()
  const view = syncView(sync)
  const text = useSyncText(sync, view)
  const [finished, setFinished] = useState(0)

  const syncing = view === 'syncing'
  const offline = view === 'offline'
  const failed = isSyncError(view)
  const needsTap = failed || view === 'reconnect' || view === 'waiting'

  async function onTap() {
    if (syncing) return
    if (offline) {
      toast.show({ message: m.sync.offlineBody })
      return
    }
    await sync.syncNow()
    setFinished((n) => n + 1)
  }

  // The bar has no room for a status line, so a tap answers with a toast once it is done.
  // Still `reconnect` means the popup was closed, or SyncProvider already said why it failed.
  useEffect(() => {
    if (finished === 0) return
    if (failed) {
      toast.show({
        message: text,
        action: { label: m.nav.settings, onAction: () => navigate({ to: '/settings' }) },
      })
    } else if (sync.state.phase === 'idle') {
      toast.show({ message: m.sync.done })
    }
    // Only a finished tap speaks up, not later background syncs.
  }, [finished])

  const Icon = syncing ? RefreshCw : offline ? CloudOff : CloudSync

  return (
    <div className="relative flex min-w-0 flex-col">
      <button
        type="button"
        aria-label={m.sync.syncNow}
        aria-describedby={statusId}
        aria-busy={syncing}
        onClick={() => void onTap()}
        className="group flex min-h-[60px] flex-1 cursor-pointer flex-col items-center justify-end gap-1 pb-[9px] text-xs leading-[1.15] font-medium text-muted-foreground outline-none"
      >
        <span
          className={cn(
            'absolute -top-[26px] grid size-14 place-items-center rounded-full ring-[5px] ring-background transition-[background-color,transform] duration-150 group-focus-visible:outline-2 group-focus-visible:-outline-offset-6 group-focus-visible:outline-current group-active:scale-95',
            offline ? 'bg-secondary text-foreground' : 'bg-primary text-primary-foreground',
          )}
        >
          <Icon className={cn('size-[26px]', syncing && 'motion-safe:animate-spin')} strokeWidth={1.9} aria-hidden="true" />
          {needsTap && (
            <span
              aria-hidden="true"
              className={cn(
                'absolute top-0 right-0 size-3.5 rounded-full ring-[3px] ring-background',
                failed ? 'bg-expense' : 'bg-foreground',
              )}
            />
          )}
        </span>
        <span aria-hidden="true">{m.nav.sync}</span>
      </button>
      <span id={statusId} role="status" className="sr-only">
        {text}
      </span>
    </div>
  )
}
