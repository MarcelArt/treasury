import { createFileRoute } from '@tanstack/react-router'
import { HomeScreen } from '#/features/home/HomeScreen'
import { LandingPage } from '#/features/landing/LandingPage'
import { AuthenticatedApp } from '#/features/shell/AuthenticatedApp'
import { useStoredSession } from '#/lib/google/session'

// Root `/`: renders the public landing page when signed out and Home inside the
// authenticated shell when a Google session exists on this device.
export const Route = createFileRoute('/')({
  component: RootIndex,
})

function RootIndex() {
  const session = useStoredSession()
  if (!session) return <LandingPage />
  return (
    <AuthenticatedApp session={session}>
      <HomeScreen />
    </AuthenticatedApp>
  )
}
