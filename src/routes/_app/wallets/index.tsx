import { createFileRoute } from '@tanstack/react-router'
import { WalletsIndex } from '#/features/wallets/WalletsLayout'

export const Route = createFileRoute('/_app/wallets/')({ component: WalletsIndex })
