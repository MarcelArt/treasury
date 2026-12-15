import { Link, useParams } from '@tanstack/react-router'
import { useI18n } from '#/lib/i18n/i18n'
import { Icon } from '#/features/ui/Icon'

/** On a wallet's page, Add entry starts in that wallet. */
function useCurrentWalletId(): string | undefined {
  return useParams({ strict: false, select: (params) => params.walletId })
}

/** Phone: the round mustard + key, above the bottom navigation. */
export function Fab() {
  const { m } = useI18n()
  const walletId = useCurrentWalletId()
  return (
    <Link
      to="/entries/new"
      search={{ walletId }}
      aria-label={m.nav.add}
      className="commit fixed right-[18px] bottom-[calc(72px+var(--sa-bottom))] z-50 grid size-16 place-items-center rounded-full md:hidden"
    >
      <Icon name="plus" size={28} strokeWidth={2.25} />
    </Link>
  )
}

/** Tablet: the full-width Add entry key in the side navigation. */
export function AddEntryKey() {
  const { m } = useI18n()
  const walletId = useCurrentWalletId()
  return (
    <Link
      to="/entries/new"
      search={{ walletId }}
      className="commit mx-0.5 mt-[18px] flex h-[52px] items-center justify-center gap-2 rounded-pill text-[15px] font-bold no-underline"
    >
      <Icon name="plus" strokeWidth={2.25} />
      <span>{m.nav.add}</span>
    </Link>
  )
}
