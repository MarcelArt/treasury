import { Link } from '@tanstack/react-router'
import { BarChart3, Coins, History, Home, Settings, Wallet } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { SyncKey } from '#/features/sync/SyncKey'
import { useI18n } from '#/lib/i18n/i18n'
import { BOTTOM_NAV_ITEMS, SIDE_NAV_ITEMS } from './nav-items'
import type { NavKey } from './nav-items'

const NAV_ICONS: Record<NavKey, LucideIcon> = {
  home: Home,
  wallets: Wallet,
  gold: Coins,
  history: History,
  summary: BarChart3,
  settings: Settings,
}

/**
 * Phone navigation (below 768px): a 60px charcoal bar above the home indicator,
 * with the mustard Sync key raised through its middle.
 */
export function BottomNav() {
  const { m } = useI18n()
  return (
    <nav
      aria-label={m.nav.label}
      data-surface="band"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-[1fr_1fr_60px_1fr_1fr] bg-background pb-[var(--sa-bottom)] md:hidden"
    >
      {BOTTOM_NAV_ITEMS.start.map((item) => (
        <NavTab key={item.key} item={item} />
      ))}
      <SyncKey />
      {BOTTOM_NAV_ITEMS.end.map((item) => (
        <NavTab key={item.key} item={item} />
      ))}
    </nav>
  )
}

function NavTab({ item }: { item: (typeof SIDE_NAV_ITEMS)[number] }) {
  const { m } = useI18n()
  const NavIcon = NAV_ICONS[item.key]
  return (
    <Link
      to={item.to}
      activeOptions={{ exact: item.exact }}
      className="relative flex min-h-[60px] min-w-0 flex-col items-center justify-center gap-1 text-center text-xs leading-[1.15] tracking-[-0.02em] no-underline max-[350px]:text-[12px] max-[350px]:tracking-[-0.04em] transition-colors -outline-offset-4"
      activeProps={{
        className:
          'font-semibold text-foreground before:absolute before:top-0 before:h-[3px] before:w-7 before:rounded-b-full before:bg-foreground',
      }}
      inactiveProps={{ className: 'font-medium text-muted-foreground' }}
    >
      <NavIcon className="size-[22px] flex-none" strokeWidth={1.8} aria-hidden="true" />
      <span className="max-w-full truncate">{m.nav[item.key]}</span>
    </Link>
  )
}
