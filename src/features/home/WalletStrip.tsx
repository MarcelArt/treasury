import { useId } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRightIcon, PlusIcon, TriangleAlertIcon } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { AmountText } from '#/features/money/AmountText'
import { useI18n } from '#/lib/i18n/i18n'
import type { Wallet } from '#/lib/ledger/types'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { HEADING_LINK, SectionHeading } from './SectionHeading'

/**
 * Active wallets in a row that scrolls sideways, ending with New wallet. Each
 * card opens its wallet; its + goes straight to Add entry there.
 */
export function WalletStrip({
  wallets,
  balances,
  onNewWallet,
}: {
  wallets: readonly Wallet[]
  balances: ReadonlyMap<string, number>
  onNewWallet: () => void
}) {
  const { m } = useI18n()
  const titleId = useId()

  if (wallets.length === 0) {
    return (
      <Card className="items-center gap-2.5 p-6 text-center">
        <h2 className="text-base font-semibold text-foreground">{m.home.emptyTitle}</h2>
        <p className="max-w-[40ch] text-sm text-muted-foreground">{m.home.emptyBody}</p>
        <Button type="button" size="lg" className="mt-1" onClick={onNewWallet}>
          <PlusIcon data-icon="inline-start" />
          {m.home.createFirst}
        </Button>
      </Card>
    )
  }

  return (
    <section aria-labelledby={titleId} className="flex min-w-0 flex-col gap-2">
      <SectionHeading id={titleId} title={m.nav.wallets}>
        <Link to="/wallets" aria-label={m.home.seeWallets} className={HEADING_LINK}>
          <ChevronRightIcon className="size-5" aria-hidden="true" />
        </Link>
      </SectionHeading>
      <ul className="scroll-row -mx-4 flex snap-x scroll-px-4 items-stretch gap-2.5 px-4 pb-1">
        {wallets.map((wallet) => (
          <WalletTile key={wallet.id} wallet={wallet} balance={balances.get(wallet.id) ?? 0} />
        ))}
        <li className="flex flex-none snap-start">
          <button
            type="button"
            onClick={onNewWallet}
            className="flex w-28 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-input px-2 text-[14px] font-medium text-foreground transition-colors hover:bg-accent"
          >
            <PlusIcon className="size-5" aria-hidden="true" />
            {m.wallets.newWallet}
          </button>
        </li>
      </ul>
    </section>
  )
}

function WalletTile({ wallet, balance }: { wallet: Wallet; balance: number }) {
  const { m } = useI18n()
  const { privacyMode } = useDeviceSettings()
  const below = balance < 0 && !privacyMode

  return (
    <li className="relative flex max-w-[280px] min-w-[184px] flex-none snap-start flex-col justify-between gap-4 rounded-lg border border-border bg-card p-3.5 transition-colors hover:border-input hover:bg-accent/40">
      <div className="flex items-start justify-between gap-3">
        <Link
          to="/wallets/$walletId"
          params={{ walletId: wallet.id }}
          className="min-w-0 no-underline outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ring"
        >
          <span className="block truncate text-[15px] font-semibold text-foreground">{wallet.name}</span>
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            {wallet.currency}
            {below && (
              <span className="flex items-center gap-1 font-medium whitespace-nowrap text-expense">
                <TriangleAlertIcon className="size-3.5" aria-hidden="true" />
                {m.wallets.belowZero}
              </span>
            )}
          </span>
        </Link>
        <Link
          to="/wallets/$walletId"
          params={{ walletId: wallet.id }}
          search={{ add: 'expense' }}
          aria-label={m.entries.addToWallet(wallet.name)}
          className="touch-hit relative z-10 -mt-0.5 -mr-0.5 inline-flex size-9 flex-none items-center justify-center rounded-full bg-secondary text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
        >
          <PlusIcon className="size-[18px]" aria-hidden="true" />
        </Link>
      </div>
      <AmountText
        amount={balance}
        currency={wallet.currency}
        tone="balance"
        className="text-[17px] font-semibold tracking-[-0.01em]"
      />
    </li>
  )
}
