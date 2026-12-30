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
  /** Right-aligned actions. With them the row stays in view under the top bar. */
  actions?: ReactNode
}

/**
 * A screen's title row, on the same charcoal band as the `TopBar` above it. It
 * scrolls away with the page unless it carries actions.
 */
export function ScreenHeader({ title, titleId, back, leading, meta, actions }: ScreenHeaderProps) {
  const { m } = useI18n()
  const backLabel = { '/': m.entries.backHome, '/wallets': m.wallets.backToWallets, '/settings': m.nav.settings }

  return (
    <div
      data-surface="band"
      className={cn(
        'flex min-h-12 items-center justify-between gap-3 bg-background px-4 pt-1 pb-3',
        actions && 'sticky top-[calc(3.25rem+var(--sa-top))] z-10',
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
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
        <h1 id={titleId} className="truncate text-[17px] font-semibold tracking-[-0.01em] text-foreground">
          {title}
        </h1>
        {meta}
      </div>
      {actions && <div className="flex flex-none items-center gap-1.5">{actions}</div>}
    </div>
  )
}
