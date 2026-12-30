import type { ReactNode } from 'react'
import { useLocation } from '@tanstack/react-router'
import { Toaster } from '#/features/feedback/Toaster'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'
import { BottomNav } from './BottomNav'
import { SideNav } from './SideNav'
import { TopBar } from './TopBar'

/**
 * Three-tier responsive app layout. Chrome is one charcoal band in both themes:
 * - Phone (< 768px): single column above the 60px BottomNav with its raised Sync key.
 * - Tablet (768–1023px): sticky 64px icon-rail SideNav beside full-width workspace.
 * - Desktop (>= 1024px): sticky collapsible 232px/60px SideNav beside full-width workspace.
 * The `TopBar` stays mounted between screens; on phones a `ScreenHeader` lays its title over the bar's app name.
 * Switching tiers is pure CSS so there is no layout jump while loading.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const fullScreen = useLocation({ select: (location) => location.pathname.startsWith('/entries') })
  const { sidebarCollapsed } = useDeviceSettings()

  return (
    <div
      className={cn(
        'group/shell min-h-dvh md:grid md:grid-cols-[64px_minmax(0,1fr)]',
        sidebarCollapsed ? 'lg:grid-cols-[60px_minmax(0,1fr)]' : 'lg:grid-cols-[232px_minmax(0,1fr)]',
      )}
    >
      <SideNav />
      <div className="min-w-0">
        <TopBar />
        <main className={cn(!fullScreen && 'pb-[calc(92px+var(--sa-bottom))] md:pb-0')}>{children}</main>
      </div>
      {!fullScreen && <BottomNav />}
      <Toaster raised={!fullScreen} />
    </div>
  )
}
