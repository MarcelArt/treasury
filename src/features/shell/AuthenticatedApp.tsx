import type { ReactNode } from 'react'
import { SessionProvider } from '#/features/auth/SessionProvider'
import { AppShell } from '#/features/shell/AppShell'
import { SyncProvider } from '#/features/sync/SyncProvider'
import { LedgerProvider } from '#/lib/db/ledger-context'
import type { StoredSession } from '#/lib/google/session'

/**
 * Signed-in application chrome and data providers shared between `/` (when
 * authenticated) and every protected route under `/_app`.
 */
export function AuthenticatedApp({ session, children }: { session: StoredSession; children: ReactNode }) {
  return (
    <SessionProvider>
      <LedgerProvider accountId={session.accountId}>
        <SyncProvider>
          <AppShell>{children}</AppShell>
        </SyncProvider>
      </LedgerProvider>
    </SessionProvider>
  )
}
