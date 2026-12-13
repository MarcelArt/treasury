import { useId, useState } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import type { StoredSession } from '#/lib/google/session'
import { SettingsSection } from '#/features/settings/SettingsSection'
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
      <div className="plate mx-4 flex min-h-14 items-center gap-3 rounded-plate px-4 py-2.5 md:mx-6 md:max-w-[480px]">
        <Avatar session={session} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold">{session.name || session.email}</span>
          {session.email && <span className="mt-px block truncate text-[13px] text-fg-muted">{session.email}</span>}
        </span>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setSigningOut(true)}
          className="key min-h-12 flex-none rounded-[24px] px-[18px] text-[15px] font-semibold"
        >
          {m.auth.signOut}
        </button>
      </div>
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
        width={40}
        height={40}
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="size-10 flex-none rounded-full object-cover"
      />
    )
  }
  return (
    <span aria-hidden="true" className="readout grid size-10 flex-none place-items-center rounded-full text-base font-bold">
      {initial}
    </span>
  )
}
