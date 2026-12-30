import { useState } from 'react'
import { LogOut, PanelLeft } from 'lucide-react'
import { AppMark } from '#/components/AppMark'
import { Button } from '#/components/ui/button'
import { SignOutDialog } from '#/features/auth/SignOutDialog'
import { useI18n } from '#/lib/i18n/i18n'
import { deviceSettings, useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'
import { PrivacyToggle } from './PrivacyToggle'

/**
 * The 52px charcoal bar at the top of every signed-in screen, continuous with
 * the side rail from tablets up: the app's name, the privacy toggle and Sign out.
 * The shell renders it once. A screen's own title and actions go in its
 * `ScreenHeader`: over the app's name on phones (keep its `right-22` as wide as
 * the two buttons here), and in a row below from tablets up.
 */
export function TopBar() {
  const { m } = useI18n()
  const { sidebarCollapsed } = useDeviceSettings()
  const [signingOut, setSigningOut] = useState(false)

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
        {/* The rail shows the mark from tablets up, and the name while it is expanded. */}
        <AppMark size={30} className="ring-1 ring-border md:hidden" />
        <span
          className={cn(
            'truncate text-xl font-bold tracking-[-0.02em] text-foreground',
            !sidebarCollapsed && 'lg:hidden',
          )}
        >
          {m.appName}
        </span>
      </div>
      <div className="flex flex-none items-center gap-2">
        <PrivacyToggle bar />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="touch-hit -mr-2"
          aria-label={m.auth.signOut}
          aria-haspopup="dialog"
          onClick={() => setSigningOut(true)}
        >
          <LogOut className="size-[21px]" strokeWidth={1.8} aria-hidden="true" />
        </Button>
      </div>
      {signingOut && <SignOutDialog onClose={() => setSigningOut(false)} />}
    </header>
  )
}
