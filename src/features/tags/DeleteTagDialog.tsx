import { useRef, useState } from 'react'
import { AlertCircleIcon, Trash2Icon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { useLedger } from '#/lib/db/ledger-context'
import { toast } from '#/features/feedback/toast-store'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '#/components/ui/alert-dialog'
import { Button } from '#/components/ui/button'

/** "Remove “jajan” from 14 entries?": takes the tag off every entry; the entries stay. */
export function DeleteTagDialog({ tag, count, onClose }: { tag: string; count: number; onClose: () => void }) {
  const { m } = useI18n()
  const { repo } = useLedger()
  const busy = useRef(false)
  const [failed, setFailed] = useState(false)

  async function confirm() {
    if (busy.current) return
    busy.current = true
    setFailed(false)
    try {
      const changed = await repo.deleteTag(tag)
      toast.show({ message: m.tags.removed(changed) })
      onClose()
    } catch {
      setFailed(true)
    } finally {
      busy.current = false
    }
  }

  const close = () => {
    if (!busy.current) onClose()
  }

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="break-words">{m.tags.deleteTitle(tag, count)}</AlertDialogTitle>
          <AlertDialogDescription>{m.tags.deleteBody}</AlertDialogDescription>
        </AlertDialogHeader>

        {failed && (
          <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-destructive">
            <AlertCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{m.tags.failed}</span>
          </p>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel>{m.common.cancel}</AlertDialogCancel>
          <Button type="button" variant="destructive" onClick={() => void confirm()}>
            <Trash2Icon data-icon="inline-start" />
            {m.tags.removeTag}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
