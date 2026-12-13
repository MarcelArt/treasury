import { useId, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useI18n } from '#/lib/i18n/i18n'
import { useAllEntries, useWallets } from '#/lib/db/hooks'
import { walletBalances } from '#/lib/ledger/balance'
import type { Wallet } from '#/lib/ledger/types'
import { AmountText } from '#/features/money/AmountText'
import { Icon } from '#/features/ui/Icon'
import { WalletForm } from './WalletForm'

const GROUP = 'plate mx-4 mt-1.5 overflow-hidden rounded-plate md:mx-6'

/**
 * Active wallets sorted by name, each with its balance; then a collapsed
 * "Archived (n)" section; then New wallet. Each row links to the wallet, and
 * the open wallet's row is recessed (the tablet list beside the detail).
 */
export function WalletList() {
  const { m } = useI18n()
  const wallets = useWallets({ includeArchived: true })
  const entries = useAllEntries()
  const balances = useMemo(() => walletBalances(entries ?? []), [entries])
  const [showArchived, setShowArchived] = useState(false)
  const [creating, setCreating] = useState(false)
  const archivedId = useId()
  const toggleId = useId()

  if (!wallets || !entries) return null
  const active = wallets.filter((w) => !w.archived)
  const archived = wallets.filter((w) => w.archived)

  return (
    <div>
      {active.length > 0 ? (
        <ul aria-label={m.nav.wallets} className={GROUP}>
          {active.map((w) => (
            <WalletRow key={w.id} wallet={w} balance={balances.get(w.id) ?? 0} />
          ))}
        </ul>
      ) : (
        <p className="mx-5 mt-2 text-[15px] text-fg-muted md:mx-6">{m.wallets.noWallets}</p>
      )}

      {archived.length > 0 && (
        <>
          <button
            id={toggleId}
            type="button"
            aria-expanded={showArchived}
            aria-controls={archivedId}
            onClick={() => setShowArchived((open) => !open)}
            className="mt-2 flex min-h-12 w-full items-center justify-between px-5 text-sm font-semibold text-fg-muted md:px-6"
          >
            {m.wallets.archivedN(archived.length)}
            <Icon name={showArchived ? 'chevDown' : 'chevRight'} size={18} />
          </button>
          <ul id={archivedId} aria-labelledby={toggleId} hidden={!showArchived} className={GROUP}>
            {archived.map((w) => (
              <WalletRow key={w.id} wallet={w} balance={balances.get(w.id) ?? 0} />
            ))}
          </ul>
        </>
      )}

      <div className="mx-4 mt-4 md:mx-6">
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="key inline-flex min-h-12 items-center gap-2 rounded-[24px] px-[18px] text-[15px] font-semibold"
        >
          <Icon name="plus" size={18} strokeWidth={2.25} />
          {m.wallets.newWallet}
        </button>
      </div>

      {creating && <WalletForm onClose={() => setCreating(false)} />}
    </div>
  )
}

function WalletRow({ wallet, balance }: { wallet: Wallet; balance: number }) {
  const { m } = useI18n()
  return (
    <li className="relative not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-4 not-first:before:h-px not-first:before:bg-border">
      <Link
        to="/wallets/$walletId"
        params={{ walletId: wallet.id }}
        className="flex min-h-14 items-center gap-3 px-4 py-2.5 no-underline"
        activeProps={{ className: 'slot' }}
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold">{wallet.name}</span>
          <span className="mt-px flex flex-wrap items-center gap-x-1.5 text-[13px] text-fg-muted">
            <span>
              {wallet.currency}
              {wallet.archived && `, ${m.wallets.archivedTag}`}
            </span>
            {balance < 0 && (
              <span className="inline-flex items-center gap-1 font-semibold text-expense">
                <Icon name="alert" size={14} strokeWidth={2} />
                {m.wallets.belowZero}
              </span>
            )}
          </span>
        </span>
        <AmountText amount={balance} currency={wallet.currency} tone="balance" className="text-[15px] font-semibold" />
        <Icon name="chevRight" size={18} className="text-fg-muted" />
      </Link>
    </li>
  )
}
