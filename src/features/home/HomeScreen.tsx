import { useId, useMemo, useState } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { useAllEntries, useWallets } from '#/lib/db/hooks'
import { totalsByCurrency, walletBalances } from '#/lib/ledger/balance'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { Icon } from '#/features/ui/Icon'
import { WalletForm } from '#/features/wallets/WalletForm'
import { TotalsStrip } from './TotalsStrip'
import { WalletCard } from './WalletCard'

/**
 * Home: one total per currency across the active wallets, then a tile per
 * active wallet with its balance. With no wallets yet, the totals say so and
 * "Create your first wallet" opens the wallet form. Archived wallets never
 * show here. Step 08 adds the recent entries.
 */
export function HomeScreen() {
  const { m } = useI18n()
  const wallets = useWallets()
  const entries = useAllEntries()
  const balances = useMemo(() => walletBalances(entries ?? []), [entries])
  const totals = useMemo(() => totalsByCurrency(wallets ?? [], balances), [wallets, balances])
  const [creating, setCreating] = useState(false)
  const walletsId = useId()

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
        </div>
      )}
      {creating && <WalletForm onClose={() => setCreating(false)} />}
    </>
  )
}
