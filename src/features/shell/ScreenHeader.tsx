import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, Eye, EyeOff, PanelLeft } from 'lucide-react'
import { AppMark } from '#/components/AppMark'
import { Button } from '#/components/ui/button'
import { useI18n } from '#/lib/i18n/i18n'
import { deviceSettings, useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'

export interface ScreenHeaderProps {
  title: string
  /** Optional `id` for the `<h1>` so a wrapping landmark can reference it with `aria-labelledby`. */
  titleId?: string
  /**
   * Home: the title is the app name wherever the side rail does not show it
   * (with the mark on phones, which have no rail), and the privacy toggle is
   * left to the balance cards.
   */
  brand?: boolean
  /** On phones, a back link to this screen, for screens that have no tab in the bottom bar. */
  back?: '/' | '/wallets'
  /** Optional element before the title (e.g. back link or mobile wallet switcher). */
  leading?: ReactNode
  /** Optional inline metadata after the title (e.g. currency badge, live balance). */
  meta?: ReactNode
  /** Right-aligned toolbar actions. */
  actions?: ReactNode
}

/**
 * The 52px charcoal top bar shared by every screen, continuous with the side
 * rail from tablets up. Syncing and Settings sit in the bottom bar and the
 * rail, so the header only carries the privacy toggle and the screen's own actions.
 */
export function ScreenHeader({
  title,
  titleId,
  brand = false,
  back,
  leading,
  meta,
  actions,
}: ScreenHeaderProps) {
  const { m } = useI18n()
  const { sidebarCollapsed } = useDeviceSettings()

  return (
    <header
      data-surface="band"
      className="sticky top-0 z-20 flex h-[calc(3.25rem+var(--sa-top))] items-center justify-between gap-3 bg-background px-4 pt-[var(--sa-top)]"
    >
      <div className="flex min-w-0 items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="-ml-1.5 hidden size-8 text-muted-foreground hover:text-foreground lg:inline-flex"
          aria-label={m.nav.toggleSidebar}
          aria-pressed={sidebarCollapsed}
          onClick={() => deviceSettings.update({ sidebarCollapsed: !sidebarCollapsed })}
        >
          <PanelLeft className="size-[18px]" />
        </Button>
        {back && (
          <Button asChild variant="ghost" size="icon-sm" className="touch-hit -ml-2 md:hidden">
            <Link to={back} aria-label={back === '/' ? m.entries.backHome : m.wallets.backToWallets}>
              <ChevronLeft className="size-5" aria-hidden="true" />
            </Link>
          </Button>
        )}
        {leading}
        {brand && <AppMark size={30} className="ring-1 ring-border md:hidden" />}
        <h1 id={titleId} className="truncate text-[17px] font-semibold tracking-[-0.01em] text-foreground">
          {brand ? (
            <>
              <span className={cn('text-xl font-bold tracking-[-0.02em]', !sidebarCollapsed && 'lg:hidden')}>
                {m.appName}
              </span>
              <span className={cn('hidden', !sidebarCollapsed && 'lg:inline')}>{title}</span>
            </>
          ) : (
            title
          )}
        </h1>
        {meta}
      </div>
      <div className="flex flex-none items-center gap-1.5">
        {!brand && <PrivacyToggle />}
        {actions}
      </div>
    </header>
  )
}

/** Hides or shows personal amounts on this device. */
export function PrivacyToggle({ className }: { className?: string }) {
  const { m } = useI18n()
  const { privacyMode } = useDeviceSettings()
  const Icon = privacyMode ? EyeOff : Eye
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className={className ?? 'touch-hit text-muted-foreground hover:text-foreground aria-pressed:text-foreground'}
      aria-label={privacyMode ? m.privacy.showAmounts : m.privacy.hideAmounts}
      aria-pressed={privacyMode}
      onClick={() => deviceSettings.update({ privacyMode: !privacyMode })}
    >
      <Icon className="size-[18px]" aria-hidden="true" />
    </Button>
  )
}
