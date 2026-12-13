import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { AuthError } from '#/lib/google/auth-client'
import type { DriveClient } from '#/lib/google/drive-client'
import { TOKEN_MARGIN_MS, sessionStore, useStoredSession, useStoredToken } from '#/lib/google/session'
import type { StoredSession } from '#/lib/google/session'
import { useServices } from '#/lib/services'

/** What a before-sign-out check reports: `ok` is false while changes would be lost. */
export interface BeforeSignOutResult {
  ok: boolean
  pending: number
}

export interface Session {
  session: StoredSession
  /** True while the access token has more than a minute left. */
  hasValidToken: boolean
  /** Uses the stored token at request time. */
  drive: DriveClient
  /**
   * Opens the Google popup for this account and stores the new token.
   * Call only from a click handler.
   */
  reconnect(): Promise<void>
  /** Runs every registered check (step 13 syncs here) and adds up what is still pending. */
  checkBeforeSignOut(): Promise<BeforeSignOutResult>
  /**
   * Revokes the token (best effort), forgets the token, removes the local
   * copy when asked, forgets the session and goes to /signin. The caller
   * closes the local database first.
   */
  signOut(opts: { removeLocalData: boolean }): Promise<void>
  /** Returns the function that unregisters `check`. */
  registerBeforeSignOut(check: () => Promise<BeforeSignOutResult>): () => void
}

const SessionContext = createContext<Session | null>(null)

/** Revoking needs the network; sign-out never waits longer than this for it. */
const REVOKE_TIMEOUT_MS = 4_000

/**
 * The signed-in account inside `_app`. Renders nothing once the session is
 * gone (signed out here or in another tab); the layout redirects then.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const services = useServices()
  const navigate = useNavigate()
  const session = useStoredSession()
  const token = useStoredToken()
  const checks = useRef(new Set<() => Promise<BeforeSignOutResult>>())

  // Token validity depends on the clock: re-render when the token runs out.
  const [, expire] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    if (!token) return
    const ms = token.expiresAt - TOKEN_MARGIN_MS - services.now()
    if (ms <= 0) return
    const id = setTimeout(expire, Math.min(ms + 1, 2 ** 31 - 1))
    return () => clearTimeout(id)
  }, [token, services])
  const hasValidToken = sessionStore.isTokenValid(services.now())

  const drive = useMemo(() => services.createDrive(() => sessionStore.getToken()?.value ?? null), [services])

  // Have the Google library ready before a Reconnect click.
  useEffect(() => {
    if (services.googleClientId) services.auth.preload()
  }, [services])

  const reconnect = useCallback(async () => {
    const current = sessionStore.getSession()
    if (!current) return
    const next = await services.auth.requestAccessToken({ loginHint: current.email, prompt: '' })
    // Keep each account's local copy apart: a token for another account is refused.
    const user = await services.createDrive(() => next.value).getAbout()
    if (user.permissionId !== current.accountId) {
      await services.auth.revoke(next.value)
      throw new AuthError('wrong_account')
    }
    sessionStore.setToken(next)
  }, [services])

  const registerBeforeSignOut = useCallback((check: () => Promise<BeforeSignOutResult>) => {
    checks.current.add(check)
    return () => {
      checks.current.delete(check)
    }
  }, [])

  const checkBeforeSignOut = useCallback(async () => {
    let ok = true
    let pending = 0
    for (const check of [...checks.current]) {
      const result = await check()
      ok &&= result.ok
      pending += result.pending
    }
    return { ok, pending }
  }, [])

  const signOut = useCallback(
    async ({ removeLocalData }: { removeLocalData: boolean }) => {
      const current = sessionStore.getSession()
      const stored = sessionStore.getToken()
      if (stored) await withTimeout(services.auth.revoke(stored.value).catch(() => {}), REVOKE_TIMEOUT_MS)
      sessionStore.clearToken()
      // Removed before the session is forgotten: if this fails, the person is
      // still signed in and can try again.
      if (removeLocalData && current) await services.deleteLocalData(current.accountId)
      sessionStore.clearSession()
      await navigate({ to: '/signin' })
    },
    [services, navigate],
  )

  const value = useMemo<Session | null>(
    () =>
      session && {
        session,
        hasValidToken,
        drive,
        reconnect,
        checkBeforeSignOut,
        signOut,
        registerBeforeSignOut,
      },
    [session, hasValidToken, drive, reconnect, checkBeforeSignOut, signOut, registerBeforeSignOut],
  )

  if (!value) return null
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

function withTimeout(promise: Promise<void>, ms: number): Promise<void> {
  let id: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<void>((resolve) => {
    id = setTimeout(resolve, ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(id))
}

export function useSession(): Session {
  const value = useContext(SessionContext)
  if (!value) throw new Error('useSession() needs a <SessionProvider> above it')
  return value
}
