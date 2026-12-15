import { useId, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { Link } from '@tanstack/react-router'
import { useI18n } from '#/lib/i18n/i18n'
import { useWallets } from '#/lib/db/hooks'
import type { Wallet } from '#/lib/ledger/types'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { TransferForm } from '#/features/transfers/TransferForm'
import { Icon } from '#/features/ui/Icon'
import { EMPTY_ENTRY_DRAFT, EntryForm, TopBar } from './EntryForm'
import type { AmountMode, EntryDraft } from './EntryForm'
import type { EntryFormKind } from './KindSwitch'
import { useNavigateBack } from './navigate-back'

/** `preferred` (the route's `walletId`), else the last wallet used, else the first; each only while active. */
export function defaultWalletId(active: readonly Wallet[], preferred: string | undefined, lastWalletId: string | null): string {
  const isActive = (id: string | null | undefined): id is string => id != null && active.some((w) => w.id === id)
  if (isActive(preferred)) return preferred
  if (isActive(lastWalletId)) return lastWalletId
  return active[0].id
}

/**
 * /entries/new: the kind switch and either the income / expense form or the
 * transfer form. The kind lives in the route, so `onKindChange` updates it;
 * `draft` carries the typed amount, description and tags across kind switches.
 * With no active wallet, it sends the person to create one.
 */
export function NewEntryScreen({
  kind,
  walletId,
  onKindChange,
  draft,
  onDraftChange,
  amountMode,
}: {
  kind: EntryFormKind
  walletId?: string
  onKindChange: (kind: EntryFormKind) => void
  draft?: EntryDraft
  onDraftChange?: Dispatch<SetStateAction<EntryDraft>>
  amountMode?: AmountMode
}) {
  const wallets = useWallets({ includeArchived: true })
  const { lastWalletId } = useDeviceSettings()
  const close = useNavigateBack()
  const [localDraft, setLocalDraft] = useState<EntryDraft>(EMPTY_ENTRY_DRAFT)

  const activeDraft = draft ?? localDraft
  const updateDraft = onDraftChange ?? setLocalDraft

  if (wallets === undefined) return null
  const active = wallets.filter((w) => !w.archived)
  if (active.length === 0) return <NoWallets onClose={close} />

  const chosenWalletId = defaultWalletId(active, walletId, lastWalletId)

  if (kind === 'transfer') {
    return (
      <TransferForm
        mode="add"
        wallets={wallets}
        fromWalletId={chosenWalletId}
        onKindChange={onKindChange}
        draft={activeDraft}
        onDraftChange={updateDraft}
        amountMode={amountMode}
        onClose={close}
        onDone={close}
      />
    )
  }

  return (
    <EntryForm
      wallets={wallets}
      kind={kind}
      onKindChange={onKindChange}
      walletId={chosenWalletId}
      draft={activeDraft}
      onDraftChange={updateDraft}
      amountMode={amountMode}
      onClose={close}
      onDone={close}
    />
  )
}

function NoWallets({ onClose }: { onClose: () => void }) {
  const { m } = useI18n()
  const titleId = useId()
  return (
    <section aria-labelledby={titleId} className="pt-[var(--sa-top)] md:max-w-[560px] md:px-7 md:pt-[calc(18px+var(--sa-top))]">
      <TopBar titleId={titleId} title={m.entries.addTitle} onClose={onClose} />
      <div className="mx-6 mt-5 text-center md:mx-0">
        <div className="readout rounded-plate px-[18px] py-[22px]">
          <p className="text-[15px]">{m.entries.noWallets}</p>
        </div>
        <Link
          to="/wallets"
          className="ink mt-[18px] inline-flex min-h-[52px] items-center justify-center gap-2 rounded-pill px-[22px] text-base font-bold no-underline"
        >
          <Icon name="wallets" size={20} />
          {m.entries.createWalletFirst}
        </Link>
      </div>
    </section>
  )
}
