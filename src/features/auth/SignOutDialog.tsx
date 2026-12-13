import { useId, useRef, useState } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { useLedger } from '#/lib/db/ledger-context'
import { Dialog } from '#/features/ui/Dialog'
import { Icon } from '#/features/ui/Icon'
import { useSession } from './SessionProvider'

const ACTION = 'min-h-12 min-w-24 rounded-[24px] px-[18px] text-[15px] font-semibold'

/**
 * Sign out, offering to remove this account's local copy (ticked by default).
 * Registered checks run first; if changes would be lost, a second step asks
 * "Sign out anyway?".
 */
export function SignOutDialog({ onClose }: { onClose: () => void }) {
  const { m } = useI18n()
  const session = useSession()
  const { db } = useLedger()
  const [removeLocalData, setRemoveLocalData] = useState(true)
  const [pending, setPending] = useState<number | null>(null)
  // A ref, not state: a second click before the next render is ignored too.
  const busy = useRef(false)
  const [failed, setFailed] = useState(false)
  const titleId = useId()
  const bodyId = useId()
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
    <p role="alert" className="mt-3 flex items-start gap-2 text-[15px] font-semibold text-expense">
      <Icon name="alert" size={18} strokeWidth={2} className="mt-0.5" />
      {m.auth.signOutFailed}
    </p>
  )

  if (pending !== null) {
    return (
      <Dialog key="pending" role="alertdialog" labelledBy={titleId} describedBy={bodyId} onClose={close}>
        <h2 id={titleId} className="text-[19px] leading-[1.3] font-bold">
          {m.auth.pendingTitle(pending)}
        </h2>
        <p id={bodyId} className="mt-2 text-[15px] leading-[1.45] text-fg-muted">
          {m.auth.pendingBody}
        </p>
        {failure}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" data-autofocus className={`key ${ACTION}`} onClick={close}>
            {m.common.cancel}
          </button>
          <button type="button" className={`ink-danger ${ACTION}`} onClick={() => signOut(true)}>
            {m.auth.signOutAnyway}
          </button>
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog key="confirm" labelledBy={titleId} onClose={close}>
      <h2 id={titleId} className="text-[19px] leading-[1.3] font-bold">
        {m.auth.signOutTitle}
      </h2>
      <label className="slot mt-4 flex cursor-pointer items-start gap-3 rounded-tile px-3.5 py-3">
        <input
          type="checkbox"
          checked={removeLocalData}
          onChange={(e) => setRemoveLocalData(e.target.checked)}
          aria-labelledby={checkLabelId}
          aria-describedby={checkHintId}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="grid size-6 flex-none place-items-center rounded-[7px] bg-[var(--key)] text-transparent shadow-[inset_0_1px_0_var(--key-shine),0_1px_0_var(--key-edge)] peer-checked:bg-fg peer-checked:text-bg peer-checked:shadow-[0_.5px_0_var(--ink-edge)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus"
        >
          <Icon name="check" size={16} strokeWidth={2.5} />
        </span>
        <span className="min-w-0">
          <span id={checkLabelId} className="block text-[15px] font-semibold">
            {m.auth.removeLocal}
          </span>
          <span id={checkHintId} className="mt-0.5 block text-[13px] text-fg-muted">
            {m.auth.removeLocalHint}
          </span>
        </span>
      </label>
      {failure}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" className={`key ${ACTION}`} onClick={close}>
          {m.common.cancel}
        </button>
        <button type="button" className={`ink ${ACTION}`} onClick={() => signOut(false)}>
          {m.auth.signOut}
        </button>
      </div>
    </Dialog>
  )
}
