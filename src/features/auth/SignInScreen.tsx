import { useEffect, useId, useRef, useState } from 'react'
import type { ComponentType } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { AlertCircleIcon, CheckIcon, CloudIcon, WalletIcon } from 'lucide-react'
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
import { AppMark } from '#/components/AppMark'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { GoogleMark } from './GoogleMark'

const LANGUAGES: readonly Language[] = ['en', 'id']
type IconComp = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>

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
 * First screen without a session: brand mark, the three offline/Drive promises,
 * language switch, and Continue with Google.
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

  const promises: Array<{ key: string; icon: IconComp; text: string }> = [
    { key: 'local', icon: WalletIcon, text: m.auth.promiseLocal },
    { key: 'drive', icon: CloudIcon, text: m.auth.promiseDrive },
    { key: 'server', icon: CheckIcon, text: m.auth.promiseServer },
  ]

  return (
    <div className="fixed inset-0 flex flex-col overflow-auto bg-background px-6 pt-[calc(16px+var(--sa-top))] pb-[calc(24px+var(--sa-bottom))] md:items-center md:justify-center md:p-10">
      <div className="flex justify-end md:absolute md:top-[calc(20px+var(--sa-top))] md:right-6">
        <span id={languageId} className="sr-only">
          {m.settings.language}
        </span>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          aria-labelledby={languageId}
          value={language}
          onValueChange={(next) => {
            if (next) deviceSettings.update({ language: next as Language })
          }}
        >
          {LANGUAGES.map((l) => (
            <ToggleGroupItem key={l} value={l} lang={l}>
              {LANGUAGE_NAMES[l]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <main className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center gap-6 md:flex-none">
        <div className="flex flex-col gap-3">
          <AppMark size={64} className="rounded-2xl border border-border" />
          <div>
            <h1 className="text-3xl font-bold tracking-[-0.02em] text-foreground">{m.appName}</h1>
            <p className="mt-1.5 max-w-[34ch] text-sm leading-relaxed text-muted-foreground">{m.auth.tagline}</p>
          </div>
          <Card className="gap-2.5 p-3.5">
            <ul className="flex flex-col gap-2 text-sm text-foreground">
              {promises.map(({ key, icon: ItemIcon, text }) => (
                <li key={key} className="flex items-start gap-2.5">
                  <ItemIcon className="mt-0.5 size-4 flex-none text-muted-foreground" aria-hidden />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="mt-auto flex flex-col gap-3 md:mt-0">
          {!configured ? (
            <Notice icon={AlertCircleIcon} role="status">
              {m.auth.notConfigured}
            </Notice>
          ) : (
            <>
              {error ? (
                <Notice icon={AlertCircleIcon} role="alert">
                  {errorMessage(error, m)}
                </Notice>
              ) : (
                !online && (
                  <Notice icon={CloudIcon} role="status" id={noteId} info>
                    {m.auth.offline}
                  </Notice>
                )
              )}
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={!online}
                aria-describedby={!online && !error ? noteId : undefined}
                onClick={handleSignIn}
                className="h-11 w-full gap-2.5 text-sm font-semibold"
              >
                <GoogleMark muted={!online} />
                {m.auth.continueWithGoogle}
              </Button>
            </>
          )}
          <p className="text-center text-xs text-muted-foreground">
            <Link to="/privacy" className="font-medium text-foreground underline underline-offset-4">
              {m.auth.privacy}
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}

function Notice({
  icon: NoticeIcon,
  role,
  id,
  info = false,
  children,
}: {
  icon: IconComp
  role: 'alert' | 'status'
  id?: string
  info?: boolean
  children: string
}) {
  return (
    <div
      id={id}
      role={role}
      className="flex items-start gap-2.5 rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm leading-snug text-foreground"
    >
      <NoticeIcon
        className={`mt-0.5 size-4 flex-none ${info ? 'text-muted-foreground' : 'text-destructive'}`}
        aria-hidden
      />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </div>
  )
}
