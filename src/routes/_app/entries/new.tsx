import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { EMPTY_ENTRY_DRAFT } from '#/features/entries/EntryForm'
import type { EntryDraft } from '#/features/entries/EntryForm'
import { NewEntryScreen } from '#/features/entries/NewEntryScreen'

// Zod v4 schemas plug straight into validateSearch; .catch() turns a bad
// value into the default instead of an error.
const newEntrySearch = z.object({
  kind: z.enum(['expense', 'income', 'transfer']).default('expense').catch('expense'),
  walletId: z.string().optional().catch(undefined),
})

export const Route = createFileRoute('/_app/entries/new')({
  validateSearch: newEntrySearch,
  component: NewEntryPage,
})

function NewEntryPage() {
  const { kind, walletId } = Route.useSearch()
  const navigate = Route.useNavigate()
  const [draft, setDraft] = useState<EntryDraft>(EMPTY_ENTRY_DRAFT)
  return (
    <NewEntryScreen
      kind={kind}
      walletId={walletId}
      draft={draft}
      onDraftChange={setDraft}
      onKindChange={(k) => navigate({ search: (s) => ({ ...s, kind: k }), replace: true })}
    />
  )
}
