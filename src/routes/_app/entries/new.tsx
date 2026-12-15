import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { NewEntryScreen } from '#/features/entries/NewEntryScreen'

// Zod v4 schemas plug straight into validateSearch; .catch() turns a bad
// value into the default instead of an error.
const newEntrySearch = z.object({
  kind: z.enum(['expense', 'income']).default('expense').catch('expense'), // step 09 adds 'transfer'
  walletId: z.string().optional().catch(undefined),
})

export const Route = createFileRoute('/_app/entries/new')({
  validateSearch: newEntrySearch,
  component: NewEntryPage,
})

function NewEntryPage() {
  const { kind, walletId } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <NewEntryScreen
      kind={kind}
      walletId={walletId}
      onKindChange={(k) => navigate({ search: (s) => ({ ...s, kind: k }), replace: true })}
    />
  )
}
