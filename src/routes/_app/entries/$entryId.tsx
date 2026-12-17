import { Navigate, createFileRoute } from '@tanstack/react-router'
import { useEntry } from '#/lib/db/hooks'

// Legacy route retired in step 20: resolves the entry's wallet and opens it in
// the wallet ledger's EditEntryOverlay, or falls back to /history if missing.
export const Route = createFileRoute('/_app/entries/$entryId')({
  component: EditEntryRedirectPage,
})

function EditEntryRedirectPage() {
  const { entryId } = Route.useParams()
  const entry = useEntry(entryId)
  if (entry === undefined) return null
  if (entry === null) return <Navigate to="/history" replace />
  return (
    <Navigate
      to="/wallets/$walletId"
      params={{ walletId: entry.walletId }}
      search={{ entry: entryId }}
      replace
    />
  )
}
