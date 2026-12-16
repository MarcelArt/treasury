import { useId, useRef, useState } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { useLedger } from '#/lib/db/ledger-context'
import { toast } from '#/features/feedback/toast-store'
import { Dialog } from '#/features/ui/Dialog'
import { Icon } from '#/features/ui/Icon'

const ACTION = 'inline-flex min-h-12 min-w-24 items-center justify-center gap-2 rounded-[24px] px-[18px] text-[15px] font-semibold'

/** "Remove “jajan” from 14 entries?": takes the tag off every entry; the entries stay. */
export function DeleteTagDialog({ tag, count, onClose }: { tag: string; count: number; onClose: () => void }) {
  const { m } = useI18n()
  const { repo } = useLedger()
  const busy = useRef(false)
  const [failed, setFailed] = useState(false)
  const titleId = useId()
  const bodyId = useId()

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
    <Dialog role="alertdialog" labelledBy={titleId} describedBy={bodyId} onClose={close}>
      <h2 id={titleId} className="text-[19px] leading-[1.3] font-bold break-words">
        {m.tags.deleteTitle(tag, count)}
      </h2>
      <p id={bodyId} className="mt-2 text-[15px] leading-[1.45] text-fg-muted">
        {m.tags.deleteBody}
      </p>
      {failed && (
        <p role="alert" className="mt-3 flex items-start gap-2 text-[15px] font-semibold text-expense">
          <Icon name="alert" size={18} strokeWidth={2} className="mt-0.5" />
          {m.tags.failed}
        </p>
      )}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" data-autofocus className={`key ${ACTION}`} onClick={close}>
          {m.common.cancel}
        </button>
        <button type="button" className={`ink-danger ${ACTION}`} onClick={() => void confirm()}>
          <Icon name="trash" size={18} />
          {m.tags.removeTag}
        </button>
      </div>
    </Dialog>
  )
}
