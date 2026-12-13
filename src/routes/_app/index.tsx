import { createFileRoute } from '@tanstack/react-router'
import { PlaceholderScreen } from '#/features/shell/PlaceholderScreen'

// Step 07 replaces the placeholder with HomeScreen.
export const Route = createFileRoute('/_app/')({ component: () => <PlaceholderScreen navKey="home" /> })
