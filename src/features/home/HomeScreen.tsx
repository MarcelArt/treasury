import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { LogOutIcon, SettingsIcon } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { SignOutDialog } from '#/features/auth/SignOutDialog'
import { AddGoldHoldingOverlay } from '#/features/gold/GoldHoldingOverlay'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { WalletForm } from '#/features/wallets/WalletForm'
import { useAllEntries, useGoldHoldings, useWallets } from '#/lib/db/hooks'
import { useLatestGoldPrice } from '#/lib/gold/use-gold-prices'
import { useI18n } from '#/lib/i18n/i18n'
import { totalsByCurrency, walletBalances } from '#/lib/ledger/balance'
import { BalanceCards } from './BalanceCards'
import { CashflowSection } from './CashflowSection'
import { GoldPriceSection } from './GoldPriceSection'
import { HomeMenu } from './HomeMenu'
import { WalletStrip } from './WalletStrip'

/**
 * Home, the first screen, laid out like a banking app's: the balance cards on a
 * charcoal band, then on a sheet over it the person's shortcuts, their
 * wallets, the month's cashflow and the gold price table.
 */
export function HomeScreen() {
  const { m } = useI18n()
  const activeWallets = useWallets()
  const entries = useAllEntries()
  const goldHoldings = useGoldHoldings()
  const prices = useLatestGoldPrice()
  const balances = useMemo(() => walletBalances(entries ?? []), [entries])
  const totals = useMemo(() => totalsByCurrency(activeWallets ?? [], balances), [activeWallets, balances])

  const [creating, setCreating] = useState(false)
  const [addingGold, setAddingGold] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  return (
    <div className="flex min-w-0 flex-col">
      <ScreenHeader
        title={m.nav.home}
        brand
        actions={
          <>
            <Button asChild variant="ghost" size="icon" className="touch-hit">
              <Link to="/settings" aria-label={m.nav.settings}>
                <SettingsIcon className="size-[21px]" strokeWidth={1.8} aria-hidden="true" />
              </Link>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="touch-hit -mr-2"
              aria-label={m.auth.signOut}
              aria-haspopup="dialog"
              onClick={() => setSigningOut(true)}
            >
              <LogOutIcon className="size-[21px]" strokeWidth={1.8} aria-hidden="true" />
            </Button>
          </>
        }
      />

      {activeWallets && entries && (
        <>
          <div className="bg-band pt-2 pb-11">
            <BalanceCards
              totals={totals}
              walletCount={activeWallets.length}
              goldHoldings={goldHoldings ?? []}
              goldSnapshot={prices.snapshot}
              onAddGold={() => setAddingGold(true)}
            />
          </div>

          <div className="-mt-6 flex min-w-0 flex-col gap-6 rounded-t-3xl bg-background px-4 pt-5 pb-4 md:gap-7 md:pt-6 md:pb-6">
            <HomeMenu onNewWallet={() => setCreating(true)} onAddGold={() => setAddingGold(true)} />
            <WalletStrip wallets={activeWallets} balances={balances} onNewWallet={() => setCreating(true)} />
            <div className="grid min-w-0 gap-6 md:gap-7 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] xl:gap-4">
              <CashflowSection entries={entries} wallets={activeWallets} />
              <GoldPriceSection prices={prices} />
            </div>
          </div>
        </>
      )}

      {creating && <WalletForm onClose={() => setCreating(false)} />}
      <AddGoldHoldingOverlay open={addingGold} onOpenChange={setAddingGold} />
      {signingOut && <SignOutDialog onClose={() => setSigningOut(false)} />}
    </div>
  )
}
