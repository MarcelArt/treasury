import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { LANGUAGE_NAMES, useI18n } from '#/lib/i18n/i18n'
import type { Messages } from '#/lib/i18n/messages.en'
import { AuthError } from '#/lib/google/auth-client'
import type { AuthErrorCode } from '#/lib/google/auth-client'
import { sessionStore } from '#/lib/google/session'
import { requestPersistentStorage } from '#/lib/pwa/storage'
import { useServices } from '#/lib/services'
import { deviceSettings } from '#/lib/settings/device-settings'
import type { Language } from '#/lib/settings/device-settings'
import { useOnline } from '#/lib/use-online'
import { AppMark, Icon } from '#/features/ui/Icon'
import type { IconName } from '#/features/ui/Icon'
import { SlideSwitch } from '#/features/ui/SlideSwitch'
import { GoogleMark } from './GoogleMark'

const LANGUAGES: readonly Language[] = ['en', 'id']

function errorMessage(code: AuthErrorCode, m: Messages): string {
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
 * The first screen without a session (DESIGN.md "Sign in"): brand, the three
 * promises, and Continue with Google in thumb reach. Sign-in runs only from
 * the click, which opens Google's popup (ADR-0001).
 */
export function SignInScreen() {
  const { m, language } = useI18n()
  const services = useServices()
  const navigate = useNavigate()
  const online = useOnline()
  const languageId = useId()
  const noteId = useId()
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
      await navigate({ to: '/' })
    } catch (e) {
      setError(e instanceof AuthError ? e.code : 'unknown')
    } finally {
      busy.current = false
    }
  }

  const promises: [IconName, string][] = [
    ['wallets', m.auth.promiseLocal],
    ['cloud', m.auth.promiseDrive],
    ['check', m.auth.promiseServer],
  ]

  return (
    <div className="fixed inset-0 flex flex-col overflow-auto px-6 pt-[calc(16px+var(--sa-top))] pb-[calc(24px+var(--sa-bottom))] md:items-center md:justify-center md:p-10">
      <div className="flex justify-end md:absolute md:top-[calc(20px+var(--sa-top))] md:right-6">
        <span id={languageId} className="sr-only">
          {m.settings.language}
        </span>
        <SlideSwitch
          labelledBy={languageId}
          value={language}
          onChange={(next) => deviceSettings.update({ language: next })}
          options={LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l], lang: l }))}
          className="w-[264px]"
        />
      </div>

      <main className="flex flex-1 flex-col md:w-[440px] md:flex-none">
        <div className="mt-3 md:mt-0">
          <span className="inline-block rounded-[22px] shadow-[0_2px_0_var(--key-edge),0_8px_20px_var(--drop)]">
            <AppMark size={88} />
          </span>
          <h1 className="mt-[22px] text-[40px] leading-tight font-bold tracking-[-0.02em]">{m.appName}</h1>
          <p className="mt-2 max-w-[30ch] text-[17px] leading-[1.45] text-fg-muted">{m.auth.tagline}</p>
          <ul className="readout mt-[22px] flex flex-col gap-2 rounded-plate px-4 py-3.5 text-[15px] leading-[1.45]">
            {promises.map(([icon, text]) => (
              <li key={icon} className="flex items-start gap-2.5">
                <Icon name={icon} size={18} className="mt-px text-readout-muted" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-auto pt-7">
          {!configured ? (
            <Notice icon="alert" role="status">
              {m.auth.notConfigured}
            </Notice>
          ) : (
            <>
              {error ? (
                <Notice icon="alert" role="alert">
                  {errorMessage(error, m)}
                </Notice>
              ) : (
                !online && (
                  <Notice icon="cloud" role="status" id={noteId} info>
                    {m.auth.offline}
                  </Notice>
                )
              )}
              <button
                type="button"
                disabled={!online}
                aria-describedby={!online && !error ? noteId : undefined}
                onClick={handleSignIn}
                className={`flex min-h-14 w-full items-center justify-center gap-3 rounded-[28px] text-[17px] font-bold ${online ? 'key' : 'unavailable'}`}
              >
                <GoogleMark muted={!online} />
                {m.auth.continueWithGoogle}
              </button>
            </>
          )}
          <p className="mt-3.5 text-center text-sm text-fg-muted">
            {/* /privacy arrives in step 16. */}
            <a href="/privacy" className="font-semibold text-fg underline-offset-[3px]">
              {m.auth.privacy}
            </a>
          </p>
        </div>
      </main>
    </div>
  )
}

/** A readout-style message directly above the button: errors and the offline note. */
function Notice({
  icon,
  role,
  id,
  info = false,
  children,
}: {
  icon: IconName
  role: 'alert' | 'status'
  id?: string
  info?: boolean
  children: string
}) {
  return (
    <div
      id={id}
      role={role}
      className="readout mb-3 flex items-start gap-2.5 rounded-tile px-3.5 py-3 text-[15px] leading-[1.4]"
    >
      <Icon
        name={icon}
        size={20}
        strokeWidth={2}
        className={`mt-px ${info ? 'text-readout-muted' : 'text-[var(--readout-exp)]'}`}
      />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </div>
  )
}
