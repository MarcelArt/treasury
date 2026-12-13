import { createFileRoute } from '@tanstack/react-router'
import { PlaceholderScreen } from '#/features/shell/PlaceholderScreen'

// Step 11 replaces the placeholder with SummaryScreen.
export const Route = createFileRoute('/_app/summary')({ component: () => <PlaceholderScreen navKey="summary" /> })
