import { useId, useRef, useState } from 'react'
import { AlertCircleIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { useLedger } from '#/lib/db/ledger-context'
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
import { Checkbox } from '#/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import { useSession } from './SessionProvider'

/**
 * Sign out, offering to remove this account's local copy (ticked by default).
 * Registered checks run first; if changes would be lost, an `AlertDialog` asks
 * "Sign out anyway?".
 */
export function SignOutDialog({ onClose }: { onClose: () => void }) {
  const { m } = useI18n()
  const session = useSession()
  const { db } = useLedger()
  const [removeLocalData, setRemoveLocalData] = useState(true)
  const [pending, setPending] = useState<number | null>(null)
  const busy = useRef(false)
  const [failed, setFailed] = useState(false)
  const checkId = useId()
  const checkLabelId = useId()
  const checkHintId = useId()

  async function signOut(anyway: boolean) {
    if (busy.current) return
    busy.current = true
    setFailed(false)
    try {
      if (!anyway) {
        const check = await session.checkBeforeSignOut()
        if (!check.ok) {
          setPending(check.pending)
          return
        }
      }
      // Closed first so the local copy can be removed. A later query reopens
      // it, should sign-out fail and the person stay signed in.
      db.close({ disableAutoOpen: false })
      await session.signOut({ removeLocalData })
    } catch {
      setFailed(true)
    } finally {
      busy.current = false
    }
  }

  const close = () => {
    if (!busy.current) onClose()
  }

  const failure = failed && (
    <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-destructive">
      <AlertCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{m.auth.signOutFailed}</span>
    </p>
  )

  if (pending !== null) {
    return (
      <AlertDialog
        open
        onOpenChange={(open) => {
          if (!open) close()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{m.auth.pendingTitle(pending)}</AlertDialogTitle>
            <AlertDialogDescription>{m.auth.pendingBody}</AlertDialogDescription>
          </AlertDialogHeader>
          {failure}
          <AlertDialogFooter>
            <AlertDialogCancel>{m.common.cancel}</AlertDialogCancel>
            <Button type="button" variant="destructive" onClick={() => void signOut(true)}>
              {m.auth.signOutAnyway}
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
      <DialogContent className="p-4 sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>{m.auth.signOutTitle}</DialogTitle>
          <DialogDescription className="sr-only">{m.auth.removeLocalHint}</DialogDescription>
        </DialogHeader>

        <label
          htmlFor={checkId}
          className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-muted/40 p-3"
        >
          <Checkbox
            id={checkId}
            checked={removeLocalData}
            onCheckedChange={(checked) => setRemoveLocalData(checked === true)}
            aria-labelledby={checkLabelId}
            aria-describedby={checkHintId}
            className="mt-0.5"
          />
          <span className="min-w-0">
            <span id={checkLabelId} className="block text-sm font-medium text-foreground">
              {m.auth.removeLocal}
            </span>
            <span id={checkHintId} className="mt-0.5 block text-xs text-muted-foreground">
              {m.auth.removeLocalHint}
            </span>
          </span>
        </label>

        {failure}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={close}>
            {m.common.cancel}
          </Button>
          <Button type="button" onClick={() => void signOut(false)}>
            {m.auth.signOut}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
