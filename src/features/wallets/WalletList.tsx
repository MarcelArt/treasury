import { useId, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertTriangleIcon, ChevronDownIcon, ChevronRightIcon, PlusIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { useAllEntries, useWallets } from '#/lib/db/hooks'
import { walletBalances } from '#/lib/ledger/balance'
import type { Wallet } from '#/lib/ledger/types'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'
import { AmountText } from '#/features/money/AmountText'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { WalletForm } from './WalletForm'

/**
 * Full-width `/wallets` overview: `ScreenHeader` with `+ New wallet`,
 * bordered `Card` list of active wallets with currency badge, negative warning
 * badge, and quick `+` add-entry shortcut, plus a collapsible `Archived (n)`
 * section.
 */
export function WalletsScreen() {
  const { m } = useI18n()
  const [creating, setCreating] = useState(false)

  return (
    <div className="flex min-w-0 flex-col">
      <ScreenHeader
        title={m.nav.wallets}
        back="/"
        actions={
          <Button type="button" size="sm" className="touch-hit" onClick={() => setCreating(true)}>
            <PlusIcon data-icon="inline-start" />
            <span className="max-[350px]:sr-only">{m.wallets.newWallet}</span>
          </Button>
        }
      />
      <div className="p-4">
        <WalletList onCreateWallet={() => setCreating(true)} hideCreateButton />
      </div>
      {creating && <WalletForm onClose={() => setCreating(false)} />}
    </div>
  )
}

/**
 * Active wallets sorted by name, each with its currency badge, balance, and
 * quick `+` add-entry link, followed by a collapsed `Archived (n)` section.
 */
export function WalletList({
  onCreateWallet,
  hideCreateButton = false,
}: {
  onCreateWallet?: () => void
  hideCreateButton?: boolean
} = {}) {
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

  const openCreate = () => {
    if (onCreateWallet) onCreateWallet()
    else setCreating(true)
  }

  return (
    <div className="flex flex-col gap-3">
      {active.length > 0 ? (
        <Card className="gap-0 overflow-hidden py-0">
          <ul aria-label={m.nav.wallets} className="divide-y divide-border">
            {active.map((w) => (
              <WalletRow key={w.id} wallet={w} balance={balances.get(w.id) ?? 0} />
            ))}
          </ul>
        </Card>
      ) : (
        <Card className="items-start gap-2.5 p-4">
          <p className="text-sm text-muted-foreground">{m.wallets.noWallets}</p>
          <Button type="button" size="sm" onClick={openCreate}>
            <PlusIcon data-icon="inline-start" />
            {m.wallets.newWallet}
          </Button>
        </Card>
      )}

      {archived.length > 0 && (
        <div className="flex flex-col gap-2">
          <div>
            <Button
              id={toggleId}
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={showArchived}
              aria-controls={archivedId}
              onClick={() => setShowArchived((open) => !open)}
              className="gap-1.5 px-2 text-muted-foreground hover:text-foreground"
            >
              {showArchived ? (
                <ChevronDownIcon className="size-3.5" aria-hidden="true" />
              ) : (
                <ChevronRightIcon className="size-3.5" aria-hidden="true" />
              )}
              {m.wallets.archivedN(archived.length)}
            </Button>
          </div>
          <Card hidden={!showArchived} className="gap-0 overflow-hidden py-0">
            <ul id={archivedId} aria-labelledby={toggleId} className="divide-y divide-border">
              {archived.map((w) => (
                <WalletRow key={w.id} wallet={w} balance={balances.get(w.id) ?? 0} />
              ))}
            </ul>
          </Card>
        </div>
      )}

      {!hideCreateButton && active.length > 0 && (
        <div>
          <Button type="button" size="sm" onClick={openCreate}>
            <PlusIcon data-icon="inline-start" />
            {m.wallets.newWallet}
          </Button>
        </div>
      )}

      {creating && <WalletForm onClose={() => setCreating(false)} />}
    </div>
  )
}

function WalletRow({ wallet, balance }: { wallet: Wallet; balance: number }) {
  const { m } = useI18n()
  const { privacyMode } = useDeviceSettings()
  return (
    <li className="flex items-center gap-1 pr-2 transition-colors hover:bg-muted/50">
      <Link
        to="/wallets/$walletId"
        params={{ walletId: wallet.id }}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 px-3 py-2 no-underline"
      >
        <span
          aria-hidden="true"
          className={cn(
            'size-2 flex-none rounded-full',
            wallet.archived || privacyMode ? 'bg-muted-foreground/50' : balance < 0 ? 'bg-expense' : 'bg-income',
          )}
        />
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="truncate text-sm font-medium text-foreground">{wallet.name}</span>
          <Badge variant="outline">{wallet.currency}</Badge>
          {wallet.archived && <Badge variant="secondary">{m.wallets.archivedTag}</Badge>}
          {balance < 0 && !privacyMode && (
            <Badge variant="outline" className="border-expense/40 bg-expense-muted text-expense">
              <AlertTriangleIcon className="size-3" aria-hidden="true" />
              {m.wallets.belowZero}
            </Badge>
          )}
        </span>
        <AmountText amount={balance} currency={wallet.currency} tone="balance" className="text-sm font-semibold" />
        <ChevronRightIcon className="size-4 flex-none text-muted-foreground" aria-hidden="true" />
      </Link>
      {!wallet.archived && (
        <Button
          asChild
          variant="ghost"
          size="icon-sm"
          className="flex-none text-muted-foreground hover:text-foreground"
        >
          <Link
            to="/wallets/$walletId"
            params={{ walletId: wallet.id }}
            search={{ add: 'expense' }}
            aria-label={m.entries.addToWallet(wallet.name)}
          >
            <PlusIcon className="size-4" aria-hidden="true" />
          </Link>
        </Button>
      )}
    </li>
  )
}
