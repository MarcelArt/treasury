import type { ReactNode } from 'react'
import { useLocation } from '@tanstack/react-router'
import { Toaster } from '#/features/feedback/Toaster'
import { BottomNav } from './BottomNav'
import { Fab } from './Fab'
import { SideNav } from './SideNav'

/**
 * The app's layout. Phones (below 768px): content above a fixed bottom nav
 * and the + key. Tablets: a 232px side nav beside the content. The switch is
 * CSS only, so nothing jumps while the page loads. The entry screens are a
 * full-screen calculator on phones, with no bottom nav and no + key; tablets
 * keep the side nav.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const fullScreen = useLocation({ select: (location) => location.pathname.startsWith('/entries') })
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[232px_minmax(0,1fr)]">
      <SideNav />
      {/* The bottom padding lets the last row clear the + key on phones. */}
      <main className={`min-w-0 ${fullScreen ? '' : 'pb-[calc(150px+var(--sa-bottom))] md:pb-8'}`}>{children}</main>
      {!fullScreen && <BottomNav />}
      {!fullScreen && <Fab />}
      <Toaster raised={!fullScreen} />
    </div>
  )
}
