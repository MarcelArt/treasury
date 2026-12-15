import { Link } from '@tanstack/react-router'
import { useI18n } from '#/lib/i18n/i18n'
import type { Entry, Wallet } from '#/lib/ledger/types'
import { AmountText } from '#/features/money/AmountText'
import { Icon } from '#/features/ui/Icon'

/**
 * DESIGN.md "EntryRow": the description over a meta line (time, the wallet
 * when `showWallet`, then ⇄ "To/From ‹wallet›" for a transfer half and the tag
 * chips), and the signed amount on the right. The whole row opens the entry.
 */
export function EntryRow({
  entry,
  wallet,
  otherWallet,
  showWallet,
  selected = false,
  onSelect,
}: {
  entry: Entry
  wallet: Wallet | undefined
  /** The other half's wallet, when `entry` is half of a transfer. */
  otherWallet?: Wallet
  showWallet: boolean
  /** Highlighted in the tablet split view (`aria-current="true"`). */
  selected?: boolean
  /** When set (tablet split), clicking selects the row instead of navigating. */
  onSelect?: (id: string) => void
}) {
  const { m, intlLocale } = useI18n()
  const time = new Intl.DateTimeFormat(intlLocale, { timeStyle: 'short' }).format(new Date(entry.occurredAt))

  const content = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold">{entry.description}</span>
        <span className="mt-0.5 flex items-center gap-[7px] overflow-hidden text-[13px] whitespace-nowrap text-fg-muted">
          <time dateTime={entry.occurredAt}>{time}</time>
          {showWallet && wallet && <span className="truncate">{wallet.name}</span>}
          {entry.transferId !== null && (
            <span className="inline-flex min-w-0 items-center gap-1">
              <span role="img" aria-label={m.entries.transfer} className="inline-flex flex-none">
                <Icon name="transfer" size={14} strokeWidth={2} />
              </span>
              {otherWallet && (
                <span className="truncate">
                  {entry.kind === 'expense'
                    ? m.transfers.toWallet(otherWallet.name)
                    : m.transfers.fromWallet(otherWallet.name)}
                </span>
              )}
            </span>
          )}
          {entry.tags.map((tag) => (
            <span key={tag} className="rounded-md border border-border px-[5px] text-xs leading-[17px]">
              {tag}
            </span>
          ))}
        </span>
      </span>
      {wallet && <AmountText amount={entry.amount} currency={wallet.currency} tone={entry.kind} className="text-[15px] font-semibold" />}
    </>
  )

  if (onSelect) {
    return (
      <button
        type="button"
        aria-current={selected ? 'true' : undefined}
        onClick={() => onSelect(entry.id)}
        className={`flex min-h-[58px] items-center justify-between gap-3 border-b py-2 text-left ${
          selected ? 'slot -mx-2.5 w-[calc(100%+20px)] rounded-xl border-transparent px-2.5' : 'w-full border-border'
        }`}
      >
        {content}
      </button>
    )
  }

  return (
    <Link
      to="/entries/$entryId"
      params={{ entryId: entry.id }}
      className="flex min-h-[58px] items-center justify-between gap-3 border-b border-border py-2 no-underline"
    >
      {content}
    </Link>
  )
}
