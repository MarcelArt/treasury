import { createFileRoute } from '@tanstack/react-router'
import { HistoryScreen } from '#/features/history/HistoryScreen'
import { historySearchSchema } from '#/features/history/history-filters'

export const Route = createFileRoute('/_app/history')({
  validateSearch: historySearchSchema,
  component: HistoryPage,
})

function HistoryPage() {
  const filters = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <HistoryScreen
      filters={filters}
      onFiltersChange={(next, opts) => void navigate({ search: next, replace: opts?.replace })}
    />
  )
}
