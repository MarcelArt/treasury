import { useId, useState } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import type { StoredSession } from '#/lib/google/session'
import { SettingsSection } from '#/features/settings/SettingsSection'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { useSession } from './SessionProvider'
import { SignOutDialog } from './SignOutDialog'

/** Settings › Google account: who is signed in, and Sign out. */
export function AccountSection() {
  const { m } = useI18n()
  const { session } = useSession()
  const [signingOut, setSigningOut] = useState(false)
  const id = useId()

  return (
    <SettingsSection id={id} title={m.auth.account}>
      <Card className="flex-row items-center gap-3 px-3.5 py-3">
        <Avatar session={session} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-foreground">{session.name || session.email}</span>
          {session.email && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{session.email}</span>}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-haspopup="dialog"
          onClick={() => setSigningOut(true)}
        >
          {m.auth.signOut}
        </Button>
      </Card>
      {signingOut && <SignOutDialog onClose={() => setSigningOut(false)} />}
    </SettingsSection>
  )
}

/** The Google photo, or the name's first letter when there is none or it can't load (offline). */
function Avatar({ session }: { session: StoredSession }) {
  const [broken, setBroken] = useState(false)
  const initial = (session.name || session.email).trim().charAt(0).toUpperCase()
  if (session.photoUrl && !broken) {
    return (
      <img
        src={session.photoUrl}
        alt=""
        width={36}
        height={36}
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="size-9 flex-none rounded-full object-cover"
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className="grid size-9 flex-none place-items-center rounded-full border border-border bg-muted text-sm font-semibold text-foreground"
    >
      {initial}
    </span>
  )
}
