import { useId, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { PlusIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { useAllEntries, useGoldHoldings, useWallets } from '#/lib/db/hooks'
import { useLatestGoldPrice } from '#/lib/gold/use-gold-prices'
import { totalsByCurrency, walletBalances } from '#/lib/ledger/balance'
import { CrossWalletEntryView } from '#/features/entries/CrossWalletEntryTable'
import { AddGoldHoldingOverlay } from '#/features/gold/GoldHoldingOverlay'
import { EditEntryOverlay } from '#/features/entries/EntryOverlay'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { WalletForm } from '#/features/wallets/WalletForm'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { HomeMenu } from './HomeMenu'
import { PortfolioSummary } from './PortfolioSummary'
import { WalletCard } from './WalletCard'

const RECENT_COUNT = 5

/**
 * Home, the first screen: a summary of both portfolios (cash per currency and
 * gold at buyback), shortcuts to what has no tab of its own, active wallets
 * with a quick `+` each, and the latest entries across active wallets.
 */
export function HomeScreen() {
  const { m } = useI18n()
  const allWallets = useWallets({ includeArchived: true })
  const entries = useAllEntries()
  const goldHoldings = useGoldHoldings()
  const { snapshot: goldSnapshot } = useLatestGoldPrice()
  const activeWallets = useMemo(() => (allWallets ?? []).filter((w) => !w.archived), [allWallets])
  const recent = useMemo(() => {
    const activeIds = new Set(activeWallets.map((w) => w.id))
    return (entries ?? []).filter((e) => activeIds.has(e.walletId)).slice(0, RECENT_COUNT)
  }, [activeWallets, entries])
  const balances = useMemo(() => walletBalances(entries ?? []), [entries])
  const totals = useMemo(() => totalsByCurrency(activeWallets, balances), [activeWallets, balances])

  const [creating, setCreating] = useState(false)
  const [addingGold, setAddingGold] = useState(false)
  const [editingEntryId, setEditingEntryId] = useState<string | undefined>(undefined)
  const walletsId = useId()
  const recentId = useId()

  return (
    <div className="flex min-w-0 flex-col">
      <ScreenHeader title={m.nav.home} brand />

      {allWallets && entries && (
        <div className="flex min-w-0 flex-col gap-4 p-3 md:gap-5 md:p-4">
          <PortfolioSummary
            totals={totals}
            walletCount={activeWallets.length}
            goldHoldings={goldHoldings ?? []}
            goldSnapshot={goldSnapshot}
          />

          <HomeMenu onNewWallet={() => setCreating(true)} onAddGold={() => setAddingGold(true)} />

          {activeWallets.length === 0 ? (
            <Card className="items-center gap-2.5 p-6 text-center">
              <h2 className="text-base font-semibold text-foreground">{m.home.emptyTitle}</h2>
              <p className="max-w-[40ch] text-sm text-muted-foreground">{m.home.emptyBody}</p>
              <Button type="button" className="mt-1" onClick={() => setCreating(true)}>
                <PlusIcon data-icon="inline-start" />
                {m.home.createFirst}
              </Button>
            </Card>
          ) : (
            <section aria-labelledby={walletsId} className="flex flex-col gap-2">
              <SectionHeading id={walletsId} title={m.nav.wallets} />
              <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card md:grid md:grid-cols-2 md:gap-2.5 md:divide-y-0 md:overflow-visible md:rounded-none md:border-0 md:bg-transparent lg:grid-cols-3 xl:grid-cols-4">
                {activeWallets.map((w) => (
                  <WalletCard key={w.id} wallet={w} balance={balances.get(w.id) ?? 0} />
                ))}
              </ul>
            </section>
          )}

          {recent.length > 0 && (
            <section aria-labelledby={recentId} className="flex flex-col gap-2">
              <SectionHeading id={recentId} title={m.home.recent}>
                <Button asChild variant="ghost" size="sm" className="-mr-2">
                  <Link to="/history" className="no-underline">
                    {m.home.seeAll}
                  </Link>
                </Button>
              </SectionHeading>
              <CrossWalletEntryView
                tableFrom="desktop"
                entries={recent}
                wallets={allWallets}
                selectedId={editingEntryId}
                onSelectEntry={setEditingEntryId}
              />
            </section>
          )}
        </div>
      )}

      {creating && <WalletForm onClose={() => setCreating(false)} />}

      <AddGoldHoldingOverlay open={addingGold} onOpenChange={setAddingGold} />

      <EditEntryOverlay
        entryId={editingEntryId}
        open={Boolean(editingEntryId)}
        onOpenChange={(open) => {
          if (!open) setEditingEntryId(undefined)
        }}
      />
    </div>
  )
}

function SectionHeading({ id, title, children }: { id: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-8 items-center justify-between gap-3">
      <h2 id={id} className="text-[15px] font-semibold text-foreground">
        {title}
      </h2>
      {children}
    </div>
  )
}
