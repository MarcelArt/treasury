import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeft } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { useI18n } from '#/lib/i18n/i18n'
import { cn } from '#/lib/utils'

export interface ScreenHeaderProps {
  title: string
  /** Optional `id` for the `<h1>` so a wrapping landmark can reference it with `aria-labelledby`. */
  titleId?: string
  /**
   * A back link to this screen, for screens with no tab in the bottom bar.
   * Hidden from tablets up when the side rail lists the screen itself.
   */
  back?: '/' | '/wallets' | '/settings'
  /** Optional element before the title (e.g. the wallet switcher). */
  leading?: ReactNode
  /** Optional inline metadata after the title (e.g. currency badge, live balance). */
  meta?: ReactNode
  /** Right-aligned actions. From tablets up, a row with them stays in view under the top bar. */
  actions?: ReactNode
}

/**
 * A screen's title and actions, on the same charcoal band as the `TopBar`.
 * - Phone: inside the top bar itself, over the app's name, so a title costs no
 *   row of its own. `right-22` leaves the bar's privacy toggle and Sign out clear.
 * - Tablet and desktop: a title row below the bar, which scrolls away with the
 *   page unless it carries actions.
 */
export function ScreenHeader({ title, titleId, back, leading, meta, actions }: ScreenHeaderProps) {
  const { m } = useI18n()
  const backLabel = { '/': m.entries.backHome, '/wallets': m.wallets.backToWallets, '/settings': m.nav.settings }

  return (
    <div
      data-surface="band"
      className={cn(
        'flex items-center justify-between gap-3 bg-background md:min-h-12 md:px-4 md:pt-1 md:pb-3',
        'max-md:fixed max-md:top-0 max-md:right-22 max-md:left-0 max-md:z-30 max-md:h-[calc(3.25rem+var(--sa-top))] max-md:pt-[var(--sa-top)] max-md:pr-2 max-md:pl-4',
        actions && 'md:sticky md:top-[calc(3.25rem+var(--sa-top))] md:z-10',
      )}
    >
      <div className="flex min-w-0 items-center gap-1.5 md:gap-2">
        {back && (
          <Button
            asChild
            variant="ghost"
            size="icon-sm"
            className={cn('touch-hit -ml-2', back !== '/settings' && 'md:hidden')}
          >
            <Link to={back} aria-label={backLabel[back]}>
              <ChevronLeft className="size-5" aria-hidden="true" />
            </Link>
          </Button>
        )}
        {leading}
        <h1
          id={titleId}
          className="truncate text-[19px] font-semibold tracking-[-0.02em] text-foreground md:text-[17px] md:tracking-[-0.01em]"
        >
          {title}
        </h1>
        {meta}
      </div>
      {actions && <div className="flex flex-none items-center gap-1.5">{actions}</div>}
    </div>
  )
}
