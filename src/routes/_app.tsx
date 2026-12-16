import { Navigate, Outlet, createFileRoute } from '@tanstack/react-router'
import { AppShell } from '#/features/shell/AppShell'
import { SessionProvider } from '#/features/auth/SessionProvider'
import { requireSession } from '#/features/auth/require-session'
import { SyncProvider } from '#/features/sync/SyncProvider'
import { LedgerProvider } from '#/lib/db/ledger-context'
import { useStoredSession } from '#/lib/google/session'

// Pathless layout: every signed-in destination renders inside the app shell.
// Without a session on this device, every route below redirects to /signin.
// beforeLoad runs only in the browser (defaultSsr: false, ADR-0005).
export const Route = createFileRoute('/_app')({
  beforeLoad: () => requireSession(),
  component: AppLayout,
})

function AppLayout() {
  const session = useStoredSession()
  // Signed out while here (in this tab or another): leave for /signin.
  if (!session) return <Navigate to="/signin" replace />
  return (
    <SessionProvider>
      <LedgerProvider accountId={session.accountId}>
        <SyncProvider>
          <AppShell>
            <Outlet />
          </AppShell>
        </SyncProvider>
      </LedgerProvider>
    </SessionProvider>
  )
}
