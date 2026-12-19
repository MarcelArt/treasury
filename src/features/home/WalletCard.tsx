import { Link } from '@tanstack/react-router'
import { PlusIcon, TriangleAlertIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import type { Wallet } from '#/lib/ledger/types'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { AmountText } from '#/features/money/AmountText'
import { Badge } from '#/components/ui/badge'

/**
 * Flat compact wallet card linking to `/wallets/$walletId`, with a top-right
 * quick `+` button jumping directly into that wallet's `AddEntryOverlay`.
 */
export function WalletCard({ wallet, balance }: { wallet: Wallet; balance: number }) {
  const { m } = useI18n()
  const { privacyMode } = useDeviceSettings()
  return (
    <div className="relative flex flex-col justify-between gap-2 rounded-lg border border-border bg-card p-3 transition-colors hover:bg-accent/40">
      <div className="flex items-start justify-between gap-2">
        <Link
          to="/wallets/$walletId"
          params={{ walletId: wallet.id }}
          className="min-w-0 flex-1 no-underline after:absolute after:inset-0"
        >
          <span className="block truncate text-sm font-semibold text-foreground">{wallet.name}</span>
          <span className="text-xs text-muted-foreground">{wallet.currency}</span>
        </Link>
        <Link
          to="/wallets/$walletId"
          params={{ walletId: wallet.id }}
          search={{ add: 'expense' }}
          aria-label={m.entries.addToWallet(wallet.name)}
          className="relative z-10 inline-flex size-7 flex-none items-center justify-center rounded-md border border-border bg-background text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
        >
          <PlusIcon className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <AmountText amount={balance} currency={wallet.currency} tone="balance" className="text-base font-semibold" />
        {balance < 0 && !privacyMode && (
          <Badge variant="outline" className="border-expense/40 bg-expense-muted text-expense">
            <TriangleAlertIcon className="size-3" aria-hidden="true" />
            {m.wallets.belowZero}
          </Badge>
        )}
      </div>
    </div>
  )
}
