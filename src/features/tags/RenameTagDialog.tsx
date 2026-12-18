import { useId, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertCircleIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { useAllEntries } from '#/lib/db/hooks'
import { useLedger } from '#/lib/db/ledger-context'
import { normalizeTag } from '#/lib/ledger/tags'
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldLabel } from '#/components/ui/field'
import { Input } from '#/components/ui/input'

/**
 * Rename one tag on every entry. The field shows the normalized form live
 * ("Saved as: food court"). A name that is already a tag merges the two,
 * after an `AlertDialog` confirmation.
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
  const entries = useAllEntries()
  const [text, setText] = useState(from)
  const [mergeInto, setMergeInto] = useState<string | null>(null)
  const busy = useRef(false)
  const [failed, setFailed] = useState(false)
  const inputId = useId()
  const hintId = useId()

  const target = normalizeTag(text)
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
    <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-destructive">
      <AlertCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{m.tags.failed}</span>
    </p>
  )

  if (mergeInto !== null) {
    return (
      <AlertDialog
        open
        onOpenChange={(open) => {
          if (!open) close()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="break-words">{m.tags.mergeTitle(from, mergeInto)}</AlertDialogTitle>
            <AlertDialogDescription>
              {mergeCount !== undefined ? m.tags.mergeBody(mergeCount, mergeInto) : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {failure}
          <AlertDialogFooter>
            <AlertDialogCancel>{m.common.cancel}</AlertDialogCancel>
            <Button type="button" onClick={() => void rename(mergeInto)}>
              {m.tags.merge}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    )
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <DialogContent className="p-4 sm:max-w-[400px]">
        <form noValidate onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle className="break-words">{m.tags.renameTitle(from)}</DialogTitle>
            <DialogDescription className="sr-only">{m.tags.renameTitle(from)}</DialogDescription>
          </DialogHeader>

          <Field data-invalid={target === null || undefined}>
            <FieldLabel htmlFor={inputId}>{m.tags.name}</FieldLabel>
            <Input
              id={inputId}
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={target === null}
              aria-describedby={hintId}
            />
            {target === null ? (
              <FieldError id={hintId}>{m.tags.invalidTag}</FieldError>
            ) : (
              <FieldDescription id={hintId}>
                {m.tags.savedAs}{' '}
                <code className="font-sans font-semibold break-all text-foreground">{target}</code>
              </FieldDescription>
            )}
          </Field>

          {failure}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>
              {m.common.cancel}
            </Button>
            <Button type="submit" disabled={target === null}>
              {m.common.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
