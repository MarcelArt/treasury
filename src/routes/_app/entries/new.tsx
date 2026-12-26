import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'

// Legacy route retired in step 20: redirects wallet-scoped add links into the
// wallet ledger overlay, or back to /wallets when no walletId is supplied.
const newEntrySearch = z.object({
  kind: z.enum(['expense', 'income', 'transfer', 'adjustment']).default('expense').catch('expense'),
  walletId: z.string().optional().catch(undefined),
})

export const Route = createFileRoute('/_app/entries/new')({
  validateSearch: newEntrySearch,
  beforeLoad: ({ search }) => {
    if (search.walletId) {
      throw redirect({
        to: '/wallets/$walletId',
        params: { walletId: search.walletId },
        search: { add: search.kind },
        replace: true,
      })
    }
    throw redirect({ to: '/wallets', replace: true })
  },
  component: () => null,
})
