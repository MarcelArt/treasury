import { createFileRoute } from '@tanstack/react-router'
import { GoldScreen } from '#/features/gold/GoldScreen'
import { cleanGoldSearch, goldSearchSchema } from '#/features/gold/gold-search'

export const Route = createFileRoute('/_app/gold')({
  validateSearch: goldSearchSchema,
  component: GoldPage,
})

function GoldPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <GoldScreen
      search={search}
      onSearchChange={(next, opts) => void navigate({ search: cleanGoldSearch(next), replace: opts?.replace })}
    />
  )
}
