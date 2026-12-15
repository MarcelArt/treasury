import { useId, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useI18n } from '#/lib/i18n/i18n'
import { useAllEntries, useWallets } from '#/lib/db/hooks'
import { totalsByCurrency, walletBalances } from '#/lib/ledger/balance'
import { EntryList } from '#/features/entries/EntryList'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { Icon } from '#/features/ui/Icon'
import { WalletForm } from '#/features/wallets/WalletForm'
import { TotalsStrip } from './TotalsStrip'
import { WalletCard } from './WalletCard'

const RECENT_COUNT = 10

/**
 * Home: one total per currency across the active wallets, then a tile per
 * active wallet with its balance. With no wallets yet, the totals say so and
 * "Create your first wallet" opens the wallet form. Archived wallets never
 * show here, nor do their entries. Below the tiles, the 10 most recent
 * entries and "See all".
 */
export function HomeScreen() {
  const { m } = useI18n()
  const wallets = useWallets()
  const entries = useAllEntries()
  // Like the totals, recent entries come from active wallets only; History shows the rest.
  const recent = useMemo(() => {
    const active = new Set((wallets ?? []).map((w) => w.id))
    return (entries ?? []).filter((e) => active.has(e.walletId)).slice(0, RECENT_COUNT)
  }, [wallets, entries])
  const balances = useMemo(() => walletBalances(entries ?? []), [entries])
  const totals = useMemo(() => totalsByCurrency(wallets ?? [], balances), [wallets, balances])
  const [creating, setCreating] = useState(false)
  const walletsId = useId()
  const recentId = useId()

  return (
    <>
      <ScreenHeader title={m.nav.home} brand />
      {wallets && entries && (
        <div className="md:max-w-[760px]">
          <TotalsStrip totals={totals} />
          {wallets.length === 0 ? (
            <div className="mx-6 mt-7 text-center">
              <h2 className="text-xl font-bold">{m.home.emptyTitle}</h2>
              <p className="mx-auto mt-2 max-w-[34ch] text-[15px] leading-[1.45] text-fg-muted">{m.home.emptyBody}</p>
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="ink mt-[18px] inline-flex min-h-[52px] items-center justify-center gap-2 rounded-pill px-[22px] text-base font-bold"
              >
                <Icon name="plus" size={20} strokeWidth={2.25} />
                {m.home.createFirst}
              </button>
            </div>
          ) : (
            <section aria-labelledby={walletsId}>
              <h2
                id={walletsId}
                className="mx-5 mt-3.5 mb-1 flex min-h-8 items-center text-sm font-semibold text-fg-muted md:mx-6"
              >
                {m.nav.wallets}
              </h2>
              <div className="grid grid-cols-2 gap-2.5 px-4 md:px-6">
                {wallets.map((w) => (
                  <WalletCard key={w.id} wallet={w} balance={balances.get(w.id) ?? 0} />
                ))}
              </div>
            </section>
          )}
          {recent.length > 0 && (
            <section aria-labelledby={recentId}>
              <div className="mx-5 mt-3.5 mb-1 flex min-h-8 items-center justify-between gap-3 md:mx-6">
                <h2 id={recentId} className="text-sm font-semibold text-fg-muted">
                  {m.home.recent}
                </h2>
                <Link to="/history" className="-mr-2 inline-flex min-h-11 items-center px-2 text-sm font-semibold no-underline">
                  {m.home.seeAll}
                </Link>
              </div>
              <EntryList entries={recent} wallets={wallets} showWallet />
            </section>
          )}
        </div>
      )}
      {creating && <WalletForm onClose={() => setCreating(false)} />}
    </>
  )
}
