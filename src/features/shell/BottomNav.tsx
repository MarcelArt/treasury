import { Link } from '@tanstack/react-router'
import { BarChart3, Coins, History, Home, Settings, Wallet } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { BOTTOM_NAV_ITEMS } from './nav-items'
import type { NavKey } from './nav-items'

const NAV_ICONS: Record<NavKey, LucideIcon> = {
  home: Home,
  wallets: Wallet,
  gold: Coins,
  history: History,
  summary: BarChart3,
  settings: Settings,
}

/** Phone navigation (below 768px): 60px five-tab bar above the home indicator. */
export function BottomNav() {
  const { m } = useI18n()
  return (
    <nav
      aria-label={m.nav.label}
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-card pb-[var(--sa-bottom)] md:hidden"
    >
      {BOTTOM_NAV_ITEMS.map((item) => {
        const NavIcon = NAV_ICONS[item.key]
        return (
          <Link
            key={item.key}
            to={item.to}
            activeOptions={{ exact: item.exact }}
            className="relative flex min-h-[60px] min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-center text-xs leading-[1.15] no-underline"
            activeProps={{
              className:
                'font-semibold text-foreground before:absolute before:top-0 before:inset-x-4 before:h-0.5 before:rounded-b-sm before:bg-primary',
            }}
            inactiveProps={{ className: 'font-medium text-muted-foreground' }}
          >
            <NavIcon className="size-[22px] flex-none" strokeWidth={1.8} aria-hidden="true" />
            <span className="max-w-full truncate">{m.nav[item.key]}</span>
          </Link>
        )
      })}
    </nav>
  )
}
