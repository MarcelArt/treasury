import { createFileRoute } from '@tanstack/react-router'
import { PlaceholderScreen } from '#/features/shell/PlaceholderScreen'

// Step 10 replaces the placeholder with HistoryScreen.
export const Route = createFileRoute('/_app/history')({ component: () => <PlaceholderScreen navKey="history" /> })
