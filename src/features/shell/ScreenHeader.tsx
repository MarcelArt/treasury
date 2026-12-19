import type { ReactNode } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { Eye, EyeOff, PanelLeft, Settings } from 'lucide-react'
import { AppMark } from '#/components/AppMark'
import { Button } from '#/components/ui/button'
import { SyncIndicator } from '#/features/sync/SyncIndicator'
import { useI18n } from '#/lib/i18n/i18n'
import { deviceSettings, useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'

export interface ScreenHeaderProps {
  title: string
  /** Optional `id` for the `<h1>` so a wrapping landmark can reference it with `aria-labelledby`. */
  titleId?: string
  /** On phones, shows the app mark alongside the title (Home). */
  brand?: boolean
  /** Optional element before the title (e.g. back link or mobile wallet switcher). */
  leading?: ReactNode
  /** Optional inline metadata after the title (e.g. currency badge, live balance). */
  meta?: ReactNode
  /** Right-aligned toolbar actions. */
  actions?: ReactNode
  /** Backwards-compatible alias for `actions`. */
  children?: ReactNode
}

/**
 * 52px single-line top bar shared by every screen.
 * Includes the desktop sidebar collapse toggle (`lg:`) and falls back to the
 * compact sync indicator on phones when no right-side actions are provided.
 */
export function ScreenHeader({ title, titleId, brand = false, leading, meta, actions, children }: ScreenHeaderProps) {
  const { m } = useI18n()
  const { sidebarCollapsed, privacyMode } = useDeviceSettings()
  const onSettings = useLocation({ select: (location) => location.pathname === '/settings' })
  const rightSlot = actions ?? children

  return (
    <header className="sticky top-0 z-20 flex h-[calc(3.25rem+var(--sa-top))] items-center justify-between gap-3 border-b border-border bg-card px-3 pt-[var(--sa-top)] md:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="hidden size-8 text-muted-foreground hover:text-foreground lg:inline-flex"
          aria-label={m.nav.toggleSidebar}
          aria-pressed={sidebarCollapsed}
          onClick={() => deviceSettings.update({ sidebarCollapsed: !sidebarCollapsed })}
        >
          <PanelLeft className="size-[18px]" />
        </Button>
        <span aria-hidden="true" className="hidden h-4 w-px flex-none bg-border lg:block" />
        {leading}
        {brand && <AppMark size={26} className="rounded-md md:hidden" />}
        <h1 id={titleId} className="truncate text-[17px] font-semibold tracking-[-0.01em] text-foreground">
          {title}
        </h1>
        {meta}
      </div>
      <div className="flex flex-none items-center gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className={cn('touch-hit size-8', privacyMode ? 'text-primary' : 'text-muted-foreground hover:text-foreground')}
          aria-label={privacyMode ? m.privacy.showAmounts : m.privacy.hideAmounts}
          aria-pressed={privacyMode}
          onClick={() => deviceSettings.update({ privacyMode: !privacyMode })}
        >
          {privacyMode ? (
            <EyeOff className="size-[18px]" aria-hidden="true" />
          ) : (
            <Eye className="size-[18px]" aria-hidden="true" />
          )}
        </Button>
        {/* Crowded phone headers (with actions) drop the gear: Settings is in Home's menu. */}
        {!onSettings && !rightSlot && (
          <Button
            asChild
            variant="ghost"
            size="icon-sm"
            className="touch-hit size-8 text-muted-foreground hover:text-foreground md:hidden"
          >
            <Link to="/settings" aria-label={m.nav.settings}>
              <Settings className="size-[18px]" aria-hidden="true" />
            </Link>
          </Button>
        )}
        {rightSlot ? (
          <>
            {/* Crowded phone headers still offer Sync now while Drive is not connected. */}
            <span className="flex md:hidden">
              <SyncIndicator compact onlyWhenNeeded />
            </span>
            {rightSlot}
          </>
        ) : (
          <span className="md:hidden">
            <SyncIndicator compact />
          </span>
        )}
      </div>
    </header>
  )
}
