import { redirect } from '@tanstack/react-router'
import { sessionStore } from '#/lib/google/session'
import type { StoredSession } from '#/lib/google/session'

type SessionSource = Pick<typeof sessionStore, 'getSession'>

/** `_app` guard: without a session on this device, go to /signin. */
export function requireSession(store: SessionSource = sessionStore): StoredSession {
  const session = store.getSession()
  if (!session) throw redirect({ to: '/signin' })
  return session
}

/** `/signin` guard: someone already signed in goes straight Home. */
export function redirectIfSignedIn(store: SessionSource = sessionStore): void {
  if (store.getSession()) throw redirect({ to: '/' })
}
