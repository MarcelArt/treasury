import { Outlet, createFileRoute } from '@tanstack/react-router'
import { AppShell } from '#/features/shell/AppShell'

// Pathless layout: every signed-in destination renders inside the app shell.
// Step 06 adds the sign-in guard here.
export const Route = createFileRoute('/_app')({ component: AppLayout })

function AppLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  )
}
