import type { ReactNode } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { SyncIndicator } from '#/features/sync/SyncIndicator'
import { AppMark } from '#/features/ui/Icon'

/**
 * A screen's header: sticky on phones, static on tablets. With `brand`, phones
 * show the app mark and name instead of the title (Home); the title is still
 * the page's heading for screen readers. `children` go on the right, before
 * the phone's sync indicator (tablets show it in the side nav).
 */
export function ScreenHeader({
  title,
  brand = false,
  children,
}: {
  title: string
  brand?: boolean
  children?: ReactNode
}) {
  const { m } = useI18n()
  return (
    <header className="sticky top-0 z-20 flex min-h-[52px] items-center justify-between gap-3 bg-bg px-5 pt-[calc(4px+var(--sa-top))] pb-1 md:static md:px-6 md:pt-[calc(14px+var(--sa-top))]">
      {brand && (
        <span className="flex items-center gap-2.5 text-lg font-bold md:hidden" aria-hidden="true">
          <AppMark size={28} />
          {m.appName}
        </span>
      )}
      <h1
        className={`text-2xl font-bold tracking-[-0.01em] md:text-[26px] ${brand ? 'sr-only md:not-sr-only' : ''}`}
      >
        {title}
      </h1>
      <div className="flex items-center gap-1.5">
        {children}
        <span className="md:hidden">
          <SyncIndicator />
        </span>
      </div>
    </header>
  )
}
