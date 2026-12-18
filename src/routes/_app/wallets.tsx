import { Outlet, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/_app/wallets')({
  component: () => <Outlet />,
})
