import { createFileRoute } from '@tanstack/react-router'
import { SummaryScreen } from '#/features/summary/SummaryScreen'
import { summarySearchSchema } from '#/features/summary/summary-search'

export const Route = createFileRoute('/_app/summary')({
  validateSearch: summarySearchSchema,
  component: SummaryPage,
})

function SummaryPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <SummaryScreen
      search={search}
      onSearchChange={(next, opts) => void navigate({ search: next, replace: opts?.replace })}
    />
  )
}
