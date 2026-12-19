import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useSession } from '#/features/auth/SessionProvider'
import { toast } from '#/features/feedback/toast-store'
import { usePendingCount } from '#/lib/db/hooks'
import { useLedger } from '#/lib/db/ledger-context'
import { AuthError } from '#/lib/google/auth-client'
import { sessionStore } from '#/lib/google/session'
import { useI18n } from '#/lib/i18n/i18n'
import { useServices } from '#/lib/services'
import { createSyncController } from '#/lib/sync/sync-controller'
import type { SyncState, SyncTrigger } from '#/lib/sync/sync-controller'
import { runSync } from '#/lib/sync/sync-engine'

export interface SyncApi {
  state: SyncState
  /** Wallets and entries waiting to go to Drive. */
  pending: number
  /**
   * Sync now, from a click handler only: when the token has run out it first
   * opens the Google popup to reconnect, then syncs. Failures show a toast.
   */
  syncNow(): Promise<void>
  /** Syncs if the rules allow it; never opens a popup. Step 14 calls it after an import. */
  trigger(reason: SyncTrigger): Promise<void>
}

export const SyncContext = createContext<SyncApi | null>(null)

const isOnline = () => globalThis.navigator?.onLine ?? true

/**
 * Keeps the signed-in account's local copy in step with its Drive copy. One
 * controller per account; it starts on mount and stops on unmount. Lives in
 * `_app`, inside `SessionProvider` and `LedgerProvider`.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  const { m } = useI18n()
  const services = useServices()
  const session = useSession()
  const { db, repo, accountId } = useLedger()
  const { drive, reconnect, registerBeforeSignOut, hasValidToken } = session
  const email = session.session.email
  const pending = usePendingCount() ?? 0
  // The stored time is the truth: it also moves when another tab syncs.
  const storedLastSyncedAt = useLiveQuery(() => db.meta.get('sync').then((meta) => meta?.lastSyncedAt ?? null), [db])

  const controller = useMemo(
    () =>
      createSyncController({
        run: () => runSync({ db, drive, accountId, clock: () => new Date(services.now()).toISOString() }),
        hasValidToken: () => sessionStore.isTokenValid(services.now()),
        isOnline,
        pendingCount: () => repo.pendingCount(),
        onAuthExpired: () => sessionStore.clearToken(),
        initialLastSyncedAt: null,
      }),
    [db, repo, drive, accountId, services],
  )
  useEffect(() => {
    controller.start()
    return () => controller.stop()
  }, [controller])
  const state = useSyncExternalStore(controller.subscribe, controller.getState, controller.getState)

  // When the token runs out, show the mustard Sync now button now rather than at the next tick.
  const hadToken = useRef(hasValidToken)
  useEffect(() => {
    if (hadToken.current && !hasValidToken) void controller.trigger('interval')
    hadToken.current = hasValidToken
  }, [hasValidToken, controller])

  const reconnecting = useRef(false)
  const syncNow = useCallback(async () => {
    if (isOnline() && !sessionStore.isTokenValid(services.now())) {
      if (reconnecting.current) return
      reconnecting.current = true
      try {
        await reconnect()
      } catch (e) {
        const code = e instanceof AuthError ? e.code : 'unknown'
        if (code !== 'popup_closed') {
          const message =
            code === 'popup_blocked'
              ? m.auth.popupBlocked
              : code === 'scope_denied'
                ? m.auth.scopeDenied
                : code === 'wrong_account'
                  ? m.sync.wrongAccount(email)
                  : m.sync.reconnectFailed
          toast.show({ message })
        }
        return
      } finally {
        reconnecting.current = false
      }
    }
    await controller.trigger('manual')
  }, [services, reconnect, controller, m, email])

  // Sign-out syncs first, and reports what still could not reach Drive.
  useEffect(
    () =>
      registerBeforeSignOut(async () => {
        if ((await repo.pendingCount()) > 0 && sessionStore.isTokenValid(services.now()) && isOnline()) {
          await controller.trigger('manual')
        }
        const left = await repo.pendingCount()
        return { ok: left === 0, pending: left }
      }),
    [registerBeforeSignOut, repo, controller, services],
  )

  const lastSyncedAt = storedLastSyncedAt ?? state.lastSyncedAt
  const value = useMemo<SyncApi>(
    () => ({ state: { ...state, lastSyncedAt }, pending, syncNow, trigger: controller.trigger }),
    [state, lastSyncedAt, pending, syncNow, controller],
  )
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>
}

export function useSync(): SyncApi {
  const value = useContext(SyncContext)
  if (!value) throw new Error('useSync() needs a <SyncProvider> above it')
  return value
}
