import type { ReactNode } from 'react'
import { TooltipProvider } from '#/components/ui/tooltip'
import { I18nProvider } from '#/lib/i18n/i18n'
import { ThemeSync } from './theme'

/**
 * Applies the device settings to the page: language (messages and
 * `<html lang>`) and theme (`<html data-theme>`). The root route mounts it
 * around every route; tests pass it as `renderWithRouter`'s `wrapper`.
 */
export function DeviceProviders({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <TooltipProvider>
        <ThemeSync />
        {children}
      </TooltipProvider>
    </I18nProvider>
  )
}
