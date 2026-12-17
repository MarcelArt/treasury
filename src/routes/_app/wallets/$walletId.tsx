import { createFileRoute } from '@tanstack/react-router'
import { walletLedgerSearchSchema } from '#/lib/ledger/accounting'
import { WalletDetail } from '#/features/wallets/WalletDetail'

export const Route = createFileRoute('/_app/wallets/$walletId')({
  validateSearch: walletLedgerSearchSchema,
  component: WalletPage,
})

function WalletPage() {
  const { walletId } = Route.useParams()
  const navigate = Route.useNavigate()
  return <WalletDetail walletId={walletId} onDeleted={() => navigate({ to: '/wallets', replace: true })} />
}
