import { Link } from '@tanstack/react-router'
import { PlusIcon, TriangleAlertIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import type { Wallet } from '#/lib/ledger/types'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { AmountText } from '#/features/money/AmountText'
import { Badge } from '#/components/ui/badge'

/**
 * One active wallet on Home, linking to `/wallets/$walletId`, with a quick `+`
 * that opens that wallet's Add entry overlay. A divided row on phones, a flat
 * card from tablets up: one markup, placed by grid areas.
 */
export function WalletCard({ wallet, balance }: { wallet: Wallet; balance: number }) {
  const { m } = useI18n()
  const { privacyMode } = useDeviceSettings()
  const below = balance < 0 && !privacyMode

  return (
    <li className="relative grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 px-4 py-3 transition-colors hover:bg-accent/40 md:grid-cols-[minmax(0,1fr)_auto] md:gap-y-3 md:rounded-lg md:border md:border-border md:bg-card md:p-3.5">
      <Link
        to="/wallets/$walletId"
        params={{ walletId: wallet.id }}
        className="min-w-0 no-underline after:absolute after:inset-0 md:col-start-1 md:row-start-1"
      >
        <span className="block truncate text-[15px] font-semibold text-foreground">{wallet.name}</span>
        <span className="text-xs text-muted-foreground">{wallet.currency}</span>
      </Link>

      <span className="flex min-w-0 flex-col items-end gap-1 md:col-span-2 md:row-start-2 md:flex-row md:items-baseline md:justify-between">
        <AmountText
          amount={balance}
          currency={wallet.currency}
          tone="balance"
          className="text-[15px] font-semibold md:text-lg md:tracking-[-0.01em]"
        />
        {below && (
          <Badge variant="outline" className="border-expense/40 bg-expense-muted text-expense">
            <TriangleAlertIcon className="size-3" aria-hidden="true" />
            {m.wallets.belowZero}
          </Badge>
        )}
      </span>

      <Link
        to="/wallets/$walletId"
        params={{ walletId: wallet.id }}
        search={{ add: 'expense' }}
        aria-label={m.entries.addToWallet(wallet.name)}
        className="touch-hit relative z-10 inline-flex size-9 flex-none items-center justify-center rounded-md border border-border bg-background text-foreground transition-colors hover:bg-primary hover:text-primary-foreground md:col-start-2 md:row-start-1 md:size-8"
      >
        <PlusIcon className="size-4" aria-hidden="true" />
      </Link>
    </li>
  )
}
