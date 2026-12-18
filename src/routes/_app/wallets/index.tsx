import { createFileRoute } from '@tanstack/react-router'
import { WalletsScreen } from '#/features/wallets/WalletList'

export const Route = createFileRoute('/_app/wallets/')({ component: WalletsScreen })
