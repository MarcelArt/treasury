import { createFileRoute } from '@tanstack/react-router'
import { EditEntryScreen } from '#/features/entries/EditEntryScreen'

export const Route = createFileRoute('/_app/entries/$entryId')({ component: EditEntryPage })

function EditEntryPage() {
  const { entryId } = Route.useParams()
  return <EditEntryScreen id={entryId} />
}
