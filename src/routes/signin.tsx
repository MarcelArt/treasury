import { createFileRoute } from '@tanstack/react-router'
import { SignInScreen } from '#/features/auth/SignInScreen'
import { redirectIfSignedIn } from '#/features/auth/require-session'

// Public: the only route without a session. Someone signed in goes Home.
export const Route = createFileRoute('/signin')({
  beforeLoad: () => redirectIfSignedIn(),
  component: SignInScreen,
})
