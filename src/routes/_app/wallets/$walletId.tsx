import { createFileRoute } from '@tanstack/react-router'
import { WalletDetail } from '#/features/wallets/WalletDetail'

export const Route = createFileRoute('/_app/wallets/$walletId')({ component: WalletPage })

function WalletPage() {
  const { walletId } = Route.useParams()
  const navigate = Route.useNavigate()
  return <WalletDetail walletId={walletId} onDeleted={() => navigate({ to: '/wallets', replace: true })} />
}
