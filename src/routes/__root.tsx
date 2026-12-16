import { useEffect, useRef } from 'react'
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
} from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import TanStackQueryDevtools from '../integrations/tanstack-query/devtools'
import { toast } from '#/features/feedback/toast-store'
import { useI18n } from '#/lib/i18n/i18n'
import { captureInstallPrompt } from '#/lib/pwa/install-prompt'
import { registerServiceWorker } from '#/lib/pwa/register-sw'
import { DeviceProviders } from '#/lib/settings/device-providers'
import { ServicesProvider } from '#/lib/services'
import { THEME_BOOT_SCRIPT, THEME_COLOR } from '#/lib/settings/theme'

import appCss from '../styles.css?url'

import type { QueryClient } from '@tanstack/react-query'

interface MyRouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1, viewport-fit=cover',
      },
      {
        title: 'Treasury',
      },
      // Installed, open without browser chrome; the iOS status bar stays readable.
      { name: 'mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
      {
        rel: 'preload',
        href: '/fonts/hanken-grotesk-latin-wght-normal.woff2',
        as: 'font',
        type: 'font/woff2',
        crossOrigin: 'anonymous',
      },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon-180.png' },
      { rel: 'manifest', href: '/manifest.webmanifest' },
    ],
  }),
  shellComponent: RootDocument,
  component: RootLayout,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    // data-theme and lang are set in the browser (boot script, then the providers).
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <HeadContent />
        {/* Rendered here rather than in head(): HeadContent keeps one meta per
            name. These are right for System before any script runs; applyTheme()
            sets both to the chosen theme's colour. */}
        <meta name="theme-color" content={THEME_COLOR.light} />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content={THEME_COLOR.dark} />
      </head>
      <body>
        {children}
        <TanStackDevtools
          config={{
            position: 'bottom-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
            TanStackQueryDevtools,
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}

function RootLayout() {
  return (
    <ServicesProvider>
      <DeviceProviders>
        <PwaSetup />
        <Outlet />
      </DeviceProviders>
    </ServicesProvider>
  )
}

/**
 * Once per page load, in the browser: registers the service worker (production
 * only) and keeps the browser's install offer for Settings. A waiting new
 * version shows "Update available" until it is tapped (DESIGN.md "Toast").
 */
function PwaSetup(): null {
  const { m } = useI18n()
  // The toast may come long after start; it uses the language chosen by then.
  const messages = useRef(m)
  useEffect(() => {
    messages.current = m
  }, [m])

  useEffect(() => {
    captureInstallPrompt()
    void registerServiceWorker((reload) => {
      const { pwa } = messages.current
      toast.show({
        message: pwa.updateAvailable,
        action: { label: pwa.reload, onAction: reload },
        durationMs: Infinity,
      })
    })
  }, [])

  return null
}
