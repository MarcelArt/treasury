import { Link } from '@tanstack/react-router'
import { useI18n } from '#/lib/i18n/i18n'
import { Icon } from '#/features/ui/Icon'
import { NAV_ITEMS } from './nav-items'

/** Phone navigation (below 768px): five equal columns, fixed above the home indicator. */
export function BottomNav() {
  const { m } = useI18n()
  return (
    <nav
      aria-label={m.nav.label}
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-bg px-1 pt-1.5 pb-[calc(6px+var(--sa-bottom))] md:hidden"
    >
      {NAV_ITEMS.map((item) => (
        <Link
          key={item.key}
          to={item.to}
          activeOptions={{ exact: item.exact }}
          className="relative flex min-h-[50px] flex-col items-center justify-center gap-[3px] text-center text-xs leading-[1.15] no-underline"
          activeProps={{
            className:
              'font-bold text-fg before:absolute before:-top-[7px] before:h-[3px] before:w-[22px] before:rounded-b-[3px] before:bg-fg',
          }}
          inactiveProps={{ className: 'font-medium text-fg-muted' }}
        >
          <Icon name={item.key} />
          <span>{m.nav[item.key]}</span>
        </Link>
      ))}
    </nav>
  )
}
