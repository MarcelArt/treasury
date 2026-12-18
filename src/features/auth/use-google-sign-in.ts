import { useEffect, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { AuthError } from '#/lib/google/auth-client'
import type { AuthErrorCode } from '#/lib/google/auth-client'
import { sessionStore } from '#/lib/google/session'
import type { Messages } from '#/lib/i18n/messages.en'
import { requestPersistentStorage } from '#/lib/pwa/storage'
import { useServices } from '#/lib/services'
import { useOnline } from '#/lib/use-online'

export function authErrorMessage(code: AuthErrorCode, m: Messages): string {
  switch (code) {
    case 'popup_closed':
      return m.auth.cancelled
    case 'popup_blocked':
      return m.auth.popupBlocked
    case 'scope_denied':
      return m.auth.scopeDenied
    case 'offline':
      return m.auth.offline
    default:
      return m.auth.failed
  }
}

/**
 * Shared Google sign-in flow for both `/signin` and the unauthenticated `/`
 * landing page: preloads GIS, runs the account picker, fetches the Drive
 * identity, requests persistent local storage, and lands on `/`.
 */
export function useGoogleSignIn(opts: { navigateHome?: boolean } = {}) {
  const { navigateHome = true } = opts
  const services = useServices()
  const navigate = useNavigate()
  const online = useOnline()
  const [error, setError] = useState<AuthErrorCode | null>(null)
  const busy = useRef(false)
  const configured = services.googleClientId !== ''

  // Load Google's library before the click, so its popup isn't blocked.
  useEffect(() => {
    if (configured && online) services.auth.preload()
  }, [configured, online, services])

  async function handleSignIn() {
    if (busy.current) return
    busy.current = true
    setError(null)
    try {
      const token = await services.auth.requestAccessToken({ prompt: 'select_account' })
      sessionStore.setToken(token)
      try {
        const user = await services.createDrive(() => token.value).getAbout()
        sessionStore.setSession({
          accountId: user.permissionId,
          email: user.emailAddress ?? '',
          name: user.displayName,
          photoUrl: user.photoLink ?? null,
        })
      } catch (e) {
        sessionStore.clearToken()
        throw e
      }
      // The ledger now lives on this device: ask the browser to keep it.
      void requestPersistentStorage()
      if (navigateHome) {
        await navigate({ to: '/' })
      }
    } catch (e) {
      setError(e instanceof AuthError ? e.code : 'unknown')
    } finally {
      busy.current = false
    }
  }

  return {
    configured,
    online,
    error,
    handleSignIn,
  }
}
