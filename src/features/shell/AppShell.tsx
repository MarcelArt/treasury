import type { ReactNode } from 'react'
import { useLocation } from '@tanstack/react-router'
import { Toaster } from '#/features/feedback/Toaster'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'
import { BottomNav } from './BottomNav'
import { SideNav } from './SideNav'

/**
 * Three-tier responsive app layout (Direction A · Linear Compact):
 * - Phone (< 768px): single column above a compact 52px 5-tab BottomNav, no FAB.
 * - Tablet (768–1023px): sticky 56px icon-rail SideNav beside full-width workspace.
 * - Desktop (>= 1024px): sticky collapsible 212px/52px SideNav beside full-width workspace.
 * Switching tiers is pure CSS so there is no layout jump while loading.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const fullScreen = useLocation({ select: (location) => location.pathname.startsWith('/entries') })
  const { sidebarCollapsed } = useDeviceSettings()

  return (
    <div
      className={cn(
        'min-h-dvh md:grid md:grid-cols-[56px_minmax(0,1fr)]',
        sidebarCollapsed ? 'lg:grid-cols-[52px_minmax(0,1fr)]' : 'lg:grid-cols-[212px_minmax(0,1fr)]',
      )}
    >
      <SideNav />
      <main className={cn('min-w-0', !fullScreen && 'pb-[calc(56px+var(--sa-bottom))] md:pb-0')}>{children}</main>
      {!fullScreen && <BottomNav />}
      <Toaster raised={!fullScreen} />
    </div>
  )
}
