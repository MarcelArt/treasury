import type { Wallet } from '#/lib/ledger/types'
import { Icon } from '#/features/ui/Icon'

/**
 * The wallet row's value: the chosen wallet's name and currency over a
 * native `<select>`, so phones open their own picker. It offers active
 * wallets only, narrowed to one `currency` (an edited entry keeps its
 * currency; a transfer's two wallets share one) and without the `exclude`d
 * ones (step 09). The current wallet stays listed even when it was archived
 * since, so an old entry still shows where it is.
 */
export function WalletSelect({
  wallets,
  value,
  onChange,
  currency,
  exclude = [],
  labelledBy,
}: {
  /** Every wallet, archived ones included (`useWallets({ includeArchived: true })`). */
  wallets: readonly Wallet[]
  value: string
  onChange: (walletId: string) => void
  currency?: string
  exclude?: readonly string[]
  /** Id of the visible label ("Wallet"). */
  labelledBy: string
}) {
  const options = wallets.filter(
    (w) =>
      (!w.archived || w.id === value) && (currency === undefined || w.currency === currency) && !exclude.includes(w.id),
  )
  const selected = wallets.find((w) => w.id === value)

  return (
    <span className="relative flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg text-[15px] has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-2 has-[select:focus-visible]:outline-focus">
      <span className="truncate font-semibold">{selected?.name}</span>
      <span className="text-[13px] font-medium text-fg-muted">{selected?.currency}</span>
      <Icon name="chevDown" size={18} className="ml-auto text-fg-muted" />
      <select
        aria-labelledby={labelledBy}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0"
      >
        {options.map((w) => (
          <option key={w.id} value={w.id}>
            {w.name} · {w.currency}
          </option>
        ))}
      </select>
    </span>
  )
}
