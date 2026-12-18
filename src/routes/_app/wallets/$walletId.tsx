import { createFileRoute } from '@tanstack/react-router'
import { cleanWalletLedgerSearch, walletLedgerSearchSchema } from '#/lib/ledger/accounting'
import { WalletDetail } from '#/features/wallets/WalletDetail'

export const Route = createFileRoute('/_app/wallets/$walletId')({
  validateSearch: walletLedgerSearchSchema,
  component: WalletPage,
})

function WalletPage() {
  const { walletId } = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <WalletDetail
      walletId={walletId}
      search={search}
      onSearchChange={(next, opts) =>
        void navigate({ search: cleanWalletLedgerSearch(next), replace: opts?.replace })
      }
      onDeleted={() => void navigate({ to: '/wallets', replace: true })}
    />
  )
}
