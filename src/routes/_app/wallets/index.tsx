import { createFileRoute } from '@tanstack/react-router'
import { PlaceholderScreen } from '#/features/shell/PlaceholderScreen'

// Step 07 replaces the placeholder with the wallet list.
export const Route = createFileRoute('/_app/wallets/')({ component: () => <PlaceholderScreen navKey="wallets" /> })
