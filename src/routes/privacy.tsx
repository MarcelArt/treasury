import { createFileRoute } from '@tanstack/react-router'
import { PrivacyPage } from '#/features/privacy/PrivacyPage'

// Public, outside `_app`: anyone can read it without signing in, and Google's
// consent screen links here (docs/setup/google-cloud.md).
export const Route = createFileRoute('/privacy')({
  head: () => ({ meta: [{ title: 'Privacy · Treasury' }] }),
  component: PrivacyPage,
})
