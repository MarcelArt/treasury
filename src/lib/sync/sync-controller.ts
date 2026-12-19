import { DriveAuthError, DriveOfflineError, DriveRateLimitError } from '#/lib/google/drive-client'
import { SyncRemoteFormatError } from './sync-engine'
import type { SyncResult } from './sync-engine'

export type SyncPhase = 'idle' | 'syncing' | 'offline' | 'needs-reconnect' | 'error'
export type SyncErrorKind = 'rate-limited' | 'remote-format' | 'unknown'

export interface SyncState {
  phase: SyncPhase
  lastSyncedAt: string | null
  /** Set only while `phase` is `'error'`. */
  error: SyncErrorKind | null
}

export type SyncTrigger = 'open' | 'interval' | 'online' | 'hidden' | 'manual'

export interface SyncControllerDeps {
  run: () => Promise<SyncResult>
  hasValidToken: () => boolean
  isOnline: () => boolean
  pendingCount: () => Promise<number>
  /** Clears the stored token. */
  onAuthExpired: () => void
  initialLastSyncedAt: string | null
  /** Default 5 minutes. */
  intervalMs?: number
  setTimer?: (callback: () => void, ms: number) => unknown
  clearTimer?: (id: unknown) => void
}

export interface SyncController {
  /** Syncs now (`open`), then on the interval, when the connection returns and when the page is hidden. */
  start(): void
  stop(): void
  /** Resolves once this trigger, or the follow-up run it joined, has finished. Never rejects. */
  trigger(reason: SyncTrigger): Promise<void>
  getState(): SyncState
  subscribe(listener: () => void): () => void
}

export const SYNC_INTERVAL_MS = 5 * 60_000
const FIRST_BACKOFF_MS = 30_000
const MAX_BACKOFF_MS = 15 * 60_000

/** These sync even with nothing waiting, which also pulls other devices' changes. */
const ALWAYS: ReadonlySet<SyncTrigger> = new Set(['open', 'online', 'manual'])

/**
 * Decides when to sync (step 13, "Controller"). It never asks for a token:
 * without a valid one it reports `needs-reconnect` and waits for the person
 * to tap Sync now, which reconnects first.
 */
export function createSyncController(deps: SyncControllerDeps): SyncController {
  const intervalMs = deps.intervalMs ?? SYNC_INTERVAL_MS
  const setTimer = deps.setTimer ?? ((callback: () => void, ms: number) => setTimeout(callback, ms))
  const clearTimer = deps.clearTimer ?? ((id: unknown) => clearTimeout(id as ReturnType<typeof setTimeout>))

  let state: SyncState = { phase: 'idle', lastSyncedAt: deps.initialLastSyncedAt, error: null }
  const listeners = new Set<() => void>()

  let busy = false
  let followUp: { reason: SyncTrigger; done: Promise<void>; resolve: () => void } | null = null
  let started = false
  /** Set by `stop()`: queued follow-ups are dropped, so nothing syncs after unmount. */
  let stopped = false
  let intervalTimer: unknown = null
  let retryTimer: unknown = null
  let backoffMs = 0

  function setState(patch: Partial<SyncState>) {
    const next = { ...state, ...patch }
    if (next.phase !== 'error') next.error = null
    if (next.phase === state.phase && next.error === state.error && next.lastSyncedAt === state.lastSyncedAt) return
    state = next
    for (const listener of listeners) listener()
  }

  function cancelRetry() {
    if (retryTimer !== null) clearTimer(retryTimer)
    retryTimer = null
  }

  async function attempt(reason: SyncTrigger): Promise<'ok' | 'skipped' | 'rate-limited' | 'failed'> {
    if (!deps.isOnline()) {
      setState({ phase: 'offline' })
      return 'skipped'
    }
    if (!deps.hasValidToken()) {
      setState({ phase: 'needs-reconnect' })
      return 'skipped'
    }
    try {
      if (!ALWAYS.has(reason) && (await deps.pendingCount()) === 0) {
        // Back online, or reconnected elsewhere, with nothing to send.
        if (state.phase === 'offline' || state.phase === 'needs-reconnect') setState({ phase: 'idle' })
        return 'skipped'
      }
      setState({ phase: 'syncing' })
      const result = await deps.run()
      backoffMs = 0
      cancelRetry()
      setState({ phase: 'idle', lastSyncedAt: result.syncedAt })
      return 'ok'
    } catch (e) {
      if (e instanceof DriveAuthError) {
        deps.onAuthExpired()
        setState({ phase: 'needs-reconnect' })
      } else if (e instanceof DriveOfflineError) {
        setState({ phase: 'offline' })
      } else if (e instanceof DriveRateLimitError) {
        backoffMs = backoffMs === 0 ? FIRST_BACKOFF_MS : Math.min(backoffMs * 2, MAX_BACKOFF_MS)
        cancelRetry()
        retryTimer = setTimer(() => {
          retryTimer = null
          void trigger('manual')
        }, backoffMs)
        setState({ phase: 'error', error: 'rate-limited' })
        return 'rate-limited'
      } else if (e instanceof SyncRemoteFormatError) {
        setState({ phase: 'error', error: 'remote-format' })
      } else {
        setState({ phase: 'error', error: 'unknown' })
      }
      return 'failed'
    }
  }

  async function trigger(reason: SyncTrigger): Promise<void> {
    if (busy) {
      // One follow-up run, however many triggers arrive meanwhile; it syncs
      // even with nothing waiting if any of them would have.
      if (!followUp) {
        let resolve!: () => void
        const done = new Promise<void>((r) => {
          resolve = r
        })
        followUp = { reason, done, resolve }
      } else if (ALWAYS.has(reason)) {
        followUp.reason = reason
      }
      return followUp.done
    }

    busy = true
    let outcome: Awaited<ReturnType<typeof attempt>>
    try {
      outcome = await attempt(reason)
    } finally {
      busy = false
    }

    const next = followUp
    followUp = null
    if (!next) return
    // After a rate limit the backoff timer decides when to try again.
    if (stopped || outcome === 'rate-limited') next.resolve()
    else void trigger(next.reason).then(next.resolve)
  }

  const onOnline = () => void trigger('online')
  const onOffline = () => {
    if (!busy) setState({ phase: 'offline' })
  }
  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') void trigger('hidden')
  }

  function scheduleInterval() {
    intervalTimer = setTimer(() => {
      scheduleInterval()
      void trigger('interval')
    }, intervalMs)
  }

  return {
    start() {
      if (started) return
      started = true
      stopped = false
      globalThis.addEventListener?.('online', onOnline)
      globalThis.addEventListener?.('offline', onOffline)
      globalThis.document?.addEventListener('visibilitychange', onVisibilityChange)
      scheduleInterval()
      void trigger('open')
    },

    stop() {
      if (!started) return
      started = false
      stopped = true
      globalThis.removeEventListener?.('online', onOnline)
      globalThis.removeEventListener?.('offline', onOffline)
      globalThis.document?.removeEventListener('visibilitychange', onVisibilityChange)
      if (intervalTimer !== null) clearTimer(intervalTimer)
      intervalTimer = null
      cancelRetry()
    },

    trigger,

    getState: () => state,

    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
