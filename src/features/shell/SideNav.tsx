import { Link } from '@tanstack/react-router'
import { useI18n } from '#/lib/i18n/i18n'
import { SyncIndicator } from '#/features/sync/SyncIndicator'
import { AppMark, Icon } from '#/features/ui/Icon'
import { AddEntryKey } from './Fab'
import { NAV_ITEMS } from './nav-items'

/** Tablet navigation (768px and up): brand, the five destinations, Add entry, and a footer for the sync indicator. */
export function SideNav() {
  const { m } = useI18n()
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col overflow-y-auto border-r border-border px-3 pt-[calc(14px+var(--sa-top))] pb-4 md:flex">
      <div className="flex items-center gap-2.5 px-2.5 pt-1.5 pb-4 text-xl font-bold">
        <AppMark size={30} />
        <span>{m.appName}</span>
      </div>
      <nav aria-label={m.nav.label} className="flex flex-col gap-1">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.key}
            to={item.to}
            activeOptions={{ exact: item.exact }}
            className="flex min-h-[46px] items-center gap-3 rounded-xl px-3 text-[15px] no-underline"
            activeProps={{ className: 'plate font-bold text-fg' }}
            inactiveProps={{ className: 'font-medium text-fg-muted' }}
          >
            <Icon name={item.key} />
            <span>{m.nav[item.key]}</span>
          </Link>
        ))}
      </nav>
      <AddEntryKey />
      <div className="mt-auto px-2.5 pt-4">
        <SyncIndicator />
      </div>
    </aside>
  )
}
