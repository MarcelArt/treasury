import { Outlet, createFileRoute } from '@tanstack/react-router'
import { WalletsLayout } from '#/features/wallets/WalletsLayout'

// The list column on tablets, beside the selected wallet (or a hint).
export const Route = createFileRoute('/_app/wallets')({
  component: () => (
    <WalletsLayout>
      <Outlet />
    </WalletsLayout>
  ),
})
