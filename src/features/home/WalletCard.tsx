import { Link } from '@tanstack/react-router'
import { useI18n } from '#/lib/i18n/i18n'
import type { Wallet } from '#/lib/ledger/types'
import { AmountText } from '#/features/money/AmountText'
import { Icon } from '#/features/ui/Icon'

/** DESIGN.md "WalletCard": a plate tile that links to the wallet; below zero it warns. */
export function WalletCard({ wallet, balance }: { wallet: Wallet; balance: number }) {
  const { m } = useI18n()
  return (
    <Link
      to="/wallets/$walletId"
      params={{ walletId: wallet.id }}
      className="plate flex min-h-[78px] min-w-0 flex-col justify-between gap-1.5 rounded-tile px-3.5 pt-3 pb-[11px] no-underline"
    >
      <span className="truncate text-sm font-semibold">{wallet.name}</span>
      <span>
        <AmountText amount={balance} currency={wallet.currency} tone="balance" className="block text-[17px] font-semibold" />
        {balance < 0 && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-expense">
            <Icon name="alert" size={14} strokeWidth={2} />
            {m.wallets.belowZero}
          </span>
        )}
      </span>
    </Link>
  )
}
