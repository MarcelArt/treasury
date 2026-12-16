import { useId, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { useAllEntries } from '#/lib/db/hooks'
import { useLedger } from '#/lib/db/ledger-context'
import { normalizeTag } from '#/lib/ledger/tags'
import { toast } from '#/features/feedback/toast-store'
import { Dialog } from '#/features/ui/Dialog'
import { Icon } from '#/features/ui/Icon'

const ACTION = 'inline-flex min-h-12 min-w-24 items-center justify-center gap-2 rounded-[24px] px-[18px] text-[15px] font-semibold'

/**
 * Rename one tag on every entry. The field shows the normalized form live
 * ("Saved as: food court"). A name that is already a tag merges the two, but
 * only after a second step asks; neither can be undone.
 */
export function RenameTagDialog({
  from,
  tags,
  onClose,
}: {
  from: string
  /** Every tag in use, to tell a rename from a merge. */
  tags: ReadonlyArray<{ tag: string; count: number }>
  onClose: () => void
}) {
  const { m } = useI18n()
  const { repo } = useLedger()
  // Loaded with the dialog, so the merge step can say at once how many entries it touches.
  const entries = useAllEntries()
  const [text, setText] = useState(from)
  const [mergeInto, setMergeInto] = useState<string | null>(null)
  // A ref, not state: a second click before the next render is ignored too.
  const busy = useRef(false)
  const [failed, setFailed] = useState(false)
  const titleId = useId()
  const bodyId = useId()
  const inputId = useId()
  const hintId = useId()

  const target = normalizeTag(text)
  // Every entry with either tag, each counted once.
  const mergeCount = useMemo(
    () =>
      mergeInto === null
        ? undefined
        : entries?.filter((e) => e.tags.includes(from) || e.tags.includes(mergeInto)).length,
    [entries, from, mergeInto],
  )

  async function rename(to: string) {
    if (busy.current) return
    busy.current = true
    setFailed(false)
    try {
      const changed = await repo.renameTag(from, to)
      toast.show({ message: m.tags.renamed(changed) })
      onClose()
    } catch {
      setFailed(true)
    } finally {
      busy.current = false
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (target === null) return
    if (target === from) {
      onClose()
      return
    }
    if (tags.some((t) => t.tag === target)) {
      setMergeInto(target)
      return
    }
    void rename(target)
  }

  const close = () => {
    if (!busy.current) onClose()
  }

  const failure = failed && (
    <p role="alert" className="mt-3 flex items-start gap-2 text-[15px] font-semibold text-expense">
      <Icon name="alert" size={18} strokeWidth={2} className="mt-0.5" />
      {m.tags.failed}
    </p>
  )

  if (mergeInto !== null) {
    return (
      <Dialog key="merge" role="alertdialog" labelledBy={titleId} describedBy={bodyId} onClose={close}>
        <h2 id={titleId} className="text-[19px] leading-[1.3] font-bold break-words">
          {m.tags.mergeTitle(from, mergeInto)}
        </h2>
        <p id={bodyId} className="mt-2 min-h-[1.45em] text-[15px] leading-[1.45] text-fg-muted">
          {mergeCount !== undefined && m.tags.mergeBody(mergeCount, mergeInto)}
        </p>
        {failure}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" data-autofocus className={`key ${ACTION}`} onClick={close}>
            {m.common.cancel}
          </button>
          <button type="button" className={`ink ${ACTION}`} onClick={() => void rename(mergeInto)}>
            {m.tags.merge}
          </button>
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog key="rename" labelledBy={titleId} onClose={close}>
      <form noValidate onSubmit={submit}>
        <h2 id={titleId} className="text-[19px] leading-[1.3] font-bold break-words">
          {m.tags.renameTitle(from)}
        </h2>
        <div className="mt-4">
          <label htmlFor={inputId} className="mx-0.5 mb-1.5 block text-[13px] font-medium text-fg-muted">
            {m.tags.name}
          </label>
          <span
            className={`slot flex min-h-12 items-center rounded-tile px-3.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus ${
              target === null ? 'shadow-[var(--slot-shadow),inset_0_0_0_1.5px_var(--color-expense)]' : ''
            }`}
          >
            <input
              id={inputId}
              data-autofocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={target === null}
              aria-describedby={hintId}
              className="min-w-0 flex-1 bg-transparent text-base font-semibold outline-none"
            />
          </span>
          <p id={hintId} className="mx-0.5 mt-1.5 text-[13px] text-fg-muted">
            {target === null ? (
              <span className="font-semibold text-expense">{m.tags.invalidTag}</span>
            ) : (
              <>
                {m.tags.savedAs} <code className="font-sans font-bold break-all text-fg">{target}</code>
              </>
            )}
          </p>
        </div>
        {failure}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" className={`key ${ACTION}`} onClick={close}>
            {m.common.cancel}
          </button>
          <button
            type="submit"
            disabled={target === null}
            className={target === null ? `unavailable ${ACTION}` : `ink ${ACTION}`}
          >
            {m.common.save}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
