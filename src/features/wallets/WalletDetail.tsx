import { useId, useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useI18n } from '#/lib/i18n/i18n'
import { useEntries, useWallet } from '#/lib/db/hooks'
import { useLedger } from '#/lib/db/ledger-context'
import { walletBalances } from '#/lib/ledger/balance'
import type { Wallet } from '#/lib/ledger/types'
import { EntryList } from '#/features/entries/EntryList'
import { AmountText } from '#/features/money/AmountText'
import { Dialog } from '#/features/ui/Dialog'
import { SyncIndicator } from '#/features/sync/SyncIndicator'
import { Icon } from '#/features/ui/Icon'
import { WalletForm } from './WalletForm'

const ACTION = 'inline-flex min-h-11 items-center gap-2 rounded-[24px] px-3.5 text-sm font-semibold'
const DIALOG_ACTION = 'inline-flex min-h-12 min-w-24 items-center justify-center gap-2 rounded-[24px] px-[18px] text-[15px] font-semibold'

/**
 * One wallet: its name, its balance in a readout (below zero in the expense
 * ink, with a warning) and the Edit, Archive / Unarchive and Delete actions.
 * Delete works only while the wallet has no entries. On phones a back link
 * leads to the list; on tablets this fills the detail pane beside it.
 * The wallet's entries follow the actions, grouped by day.
 */
export function WalletDetail({ walletId, onDeleted }: { walletId: string; onDeleted?: () => void }) {
  const { m } = useI18n()
  const { repo } = useLedger()
  const wallet = useWallet(walletId)
  const entries = useEntries(walletId)
  const balance = useMemo(() => walletBalances(entries ?? []).get(walletId) ?? 0, [entries, walletId])
  const [editing, setEditing] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const titleId = useId()
  const hintId = useId()
  const entriesId = useId()

  if (wallet === undefined || entries === undefined) return null
  if (wallet === null) return <WalletNotFound />

  const hasEntries = entries.length > 0

  return (
    <article aria-labelledby={titleId} className="pb-4 md:sticky md:top-0 md:max-h-dvh md:overflow-y-auto md:px-[22px] md:pt-[calc(14px+var(--sa-top))]">
      <div className="sticky top-0 z-20 flex items-center justify-between gap-3 bg-bg px-5 pt-[calc(4px+var(--sa-top))] md:hidden">
        <Link to="/wallets" className="-ml-2.5 inline-flex min-h-11 items-center gap-1 px-2 text-[15px] font-semibold no-underline">
          <Icon name="chevLeft" size={20} strokeWidth={2} />
          {m.nav.wallets}
        </Link>
        <SyncIndicator />
      </div>
      <h1 id={titleId} className="mx-5 mb-2 text-[26px] leading-tight font-bold break-words md:mx-0 md:mb-0 md:text-[19px]">
        {wallet.name}
      </h1>

      <section aria-label={m.wallets.balance} className="readout mx-4 mt-0.5 rounded-plate px-[18px] pt-3.5 pb-3 md:mx-0 md:mt-2.5">
        <div className="flex items-baseline justify-between gap-3 text-[13px] font-medium text-readout-muted">
          <span>{m.wallets.balance}</span>
          <span>
            {wallet.currency}
            {wallet.archived && `, ${m.wallets.archivedTag}`}
          </span>
        </div>
        <AmountText
          split
          amount={balance}
          currency={wallet.currency}
          tone="balance"
          numberClassName="text-[38px] leading-[1.2] font-medium tracking-[-0.015em]"
        />
        {balance < 0 && (
          <p className="flex items-center justify-end gap-1 text-[13px] font-semibold text-expense">
            <Icon name="alert" size={14} strokeWidth={2} />
            {m.wallets.belowZero}
          </p>
        )}
      </section>

      <div className="mx-4 mt-3 flex flex-wrap gap-2 md:mx-0">
        <button type="button" className={`key ${ACTION}`} onClick={() => setEditing(true)}>
          <Icon name="settings" size={18} />
          {m.wallets.edit}
        </button>
        <button
          type="button"
          className={`key ${ACTION}`}
          onClick={() => void repo.updateWallet(wallet.id, { archived: !wallet.archived })}
        >
          <Icon name="wallets" size={18} />
          {wallet.archived ? m.wallets.unarchive : m.wallets.archive}
        </button>
        {/* aria-disabled, not disabled: the key stays focusable, so its reason is read out. */}
        <button
          type="button"
          aria-disabled={hasEntries || undefined}
          aria-describedby={hasEntries ? hintId : undefined}
          className={hasEntries ? `unavailable ${ACTION}` : `key text-expense! ${ACTION}`}
          onClick={() => {
            if (!hasEntries) setConfirmingDelete(true)
          }}
        >
          <Icon name="trash" size={18} />
          {m.common.delete}
        </button>
      </div>
      {hasEntries && (
        <p id={hintId} className="mx-5 mt-2 text-[13px] text-fg-muted md:mx-0.5">
          {m.wallets.deleteHint}
        </p>
      )}

      <section aria-labelledby={entriesId} className="mt-3.5 md:-mx-6">
        <h2 id={entriesId} className="mx-5 flex min-h-8 items-center text-sm font-semibold text-fg-muted md:mx-6">
          {m.wallets.entries}
        </h2>
        {hasEntries ? (
          <EntryList entries={entries} wallets={[wallet]} showWallet={false} />
        ) : (
          <p className="mx-5 mt-2 text-[15px] text-fg-muted md:mx-6">{m.wallets.noEntries}</p>
        )}
      </section>

      {editing && <WalletForm wallet={wallet} onClose={() => setEditing(false)} />}
      {confirmingDelete && (
        <DeleteWalletDialog wallet={wallet} onClose={() => setConfirmingDelete(false)} onDeleted={onDeleted} />
      )}
    </article>
  )
}

/** "Delete “Name”?" for an empty wallet. The repository refuses if an entry arrived meanwhile. */
function DeleteWalletDialog({
  wallet,
  onClose,
  onDeleted,
}: {
  wallet: Wallet
  onClose: () => void
  onDeleted?: () => void
}) {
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
      await repo.deleteWallet(wallet.id)
      onDeleted?.()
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
        {m.wallets.deleteTitle(wallet.name)}
      </h2>
      <p id={bodyId} className="mt-2 text-[15px] leading-[1.45] text-fg-muted">
        {m.wallets.deleteBody}
      </p>
      {failed && (
        <p role="alert" className="mt-3 flex items-start gap-2 text-[15px] font-semibold text-expense">
          <Icon name="alert" size={18} strokeWidth={2} className="mt-0.5" />
          {m.wallets.deleteFailed}
        </p>
      )}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" data-autofocus className={`key ${DIALOG_ACTION}`} onClick={close}>
          {m.common.cancel}
        </button>
        <button type="button" className={`ink-danger ${DIALOG_ACTION}`} onClick={() => void confirm()}>
          <Icon name="trash" size={18} />
          {m.common.delete}
        </button>
      </div>
    </Dialog>
  )
}

function WalletNotFound() {
  const { m } = useI18n()
  return (
    <div className="mx-6 mt-7 text-center md:mx-[22px]">
      <div className="readout rounded-plate px-[18px] py-[22px]">
        <p className="text-[15px]">{m.wallets.notFound}</p>
      </div>
      <Link
        to="/wallets"
        className="key mt-[18px] inline-flex min-h-12 items-center gap-2 rounded-[24px] px-[18px] text-[15px] font-semibold no-underline"
      >
        <Icon name="chevLeft" size={18} strokeWidth={2} />
        {m.wallets.backToWallets}
      </Link>
    </div>
  )
}
