import { useId, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { PlusIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { useAllEntries, useGoldHoldings, useWallets } from '#/lib/db/hooks'
import { useLatestGoldPrice } from '#/lib/gold/use-gold-prices'
import { totalsByCurrency, walletBalances } from '#/lib/ledger/balance'
import { CrossWalletEntryView } from '#/features/entries/CrossWalletEntryTable'
import { EditEntryOverlay } from '#/features/entries/EntryOverlay'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { WalletForm } from '#/features/wallets/WalletForm'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { GoldHomeCard } from './GoldHomeCard'
import { TotalsStrip } from './TotalsStrip'
import { WalletCard } from './WalletCard'

const RECENT_COUNT = 10

/**
 * Multi-column desktop Home dashboard:
 * - Compact currency totals strip across active wallets (never converted)
 * - Responsive 1/2/3/4-column `WalletCard` grid with per-card quick `+`
 * - Recent entries (up to 10 across active wallets) opening `EditEntryOverlay` in place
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
  const [editingEntryId, setEditingEntryId] = useState<string | undefined>(undefined)
  const walletsId = useId()
  const recentId = useId()

  return (
    <div className="flex min-w-0 flex-col">
      <ScreenHeader title={m.nav.home} brand />

      {allWallets && entries && (
        <div className="flex min-w-0 flex-col gap-4 p-3 md:p-4">
          <TotalsStrip totals={totals} />

          {goldHoldings && goldHoldings.length > 0 && (
            <GoldHomeCard holdings={goldHoldings} snapshot={goldSnapshot} />
          )}

          {activeWallets.length === 0 ? (
            <Card className="items-center gap-2.5 p-6 text-center">
              <h2 className="text-base font-semibold text-foreground">{m.home.emptyTitle}</h2>
              <p className="max-w-[40ch] text-sm text-muted-foreground">{m.home.emptyBody}</p>
              <Button type="button" size="sm" className="mt-1" onClick={() => setCreating(true)}>
                <PlusIcon data-icon="inline-start" />
                {m.home.createFirst}
              </Button>
            </Card>
          ) : (
            <section aria-labelledby={walletsId} className="flex flex-col gap-2">
              <h2 id={walletsId} className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {m.nav.wallets}
              </h2>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {activeWallets.map((w) => (
                  <WalletCard key={w.id} wallet={w} balance={balances.get(w.id) ?? 0} />
                ))}
              </div>
            </section>
          )}

          {recent.length > 0 && (
            <section aria-labelledby={recentId} className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3">
                <h2 id={recentId} className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {m.home.recent}
                </h2>
                <Button asChild variant="ghost" size="xs">
                  <Link to="/history" className="no-underline">
                    {m.home.seeAll}
                  </Link>
                </Button>
              </div>
              <CrossWalletEntryView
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
