import { useId } from 'react'
import { Link } from '@tanstack/react-router'
import { useI18n } from '#/lib/i18n/i18n'
import { useWallets } from '#/lib/db/hooks'
import type { EntryKind, Wallet } from '#/lib/ledger/types'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { Icon } from '#/features/ui/Icon'
import { EntryForm, TopBar } from './EntryForm'
import type { AmountMode } from './EntryForm'
import { useNavigateBack } from './navigate-back'

/** `preferred` (the route's `walletId`), else the last wallet used, else the first; each only while active. */
export function defaultWalletId(active: readonly Wallet[], preferred: string | undefined, lastWalletId: string | null): string {
  const isActive = (id: string | null | undefined): id is string => id != null && active.some((w) => w.id === id)
  if (isActive(preferred)) return preferred
  if (isActive(lastWalletId)) return lastWalletId
  return active[0].id
}

/**
 * /entries/new: the kind switch and the income / expense form (step 09 adds
 * the transfer form). The kind lives in the route, so `onKindChange` updates
 * it; `walletId` preselects a wallet. With no active wallet, it sends the
 * person to create one.
 */
export function NewEntryScreen({
  kind,
  walletId,
  onKindChange,
  amountMode,
}: {
  kind: EntryKind
  walletId?: string
  onKindChange: (kind: EntryKind) => void
  amountMode?: AmountMode
}) {
  const wallets = useWallets({ includeArchived: true })
  const { lastWalletId } = useDeviceSettings()
  const close = useNavigateBack()

  if (wallets === undefined) return null
  const active = wallets.filter((w) => !w.archived)
  if (active.length === 0) return <NoWallets onClose={close} />

  return (
    <EntryForm
      wallets={wallets}
      kind={kind}
      onKindChange={onKindChange}
      walletId={defaultWalletId(active, walletId, lastWalletId)}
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
