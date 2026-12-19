import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { nitro } from 'nitro/vite'

// The Google sign-in popup can report back to the page only with this header
// (ADR-0001). `server` and `preview` cover Vite; `routeRules` covers the Nitro build.
const COOP = { 'Cross-Origin-Opener-Policy': 'same-origin-allow-popups' }

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  server: { headers: COOP },
  preview: { headers: COOP },
  plugins: [
    devtools(),
    nitro({
      rollupConfig: { external: [/^@sentry\//] },
      plugins: ['./server/plugins/gold-prices.ts'],
      handlers: [
        {
          route: '/api/gold-prices/latest',
          method: 'GET',
          handler: './server/api/gold-prices/latest.get.ts',
        },
        {
          route: '/api/gold-prices/history',
          method: 'GET',
          handler: './server/api/gold-prices/history.get.ts',
        },
        {
          route: '/api/gold-prices/refresh',
          method: 'POST',
          handler: './server/api/gold-prices/refresh.post.ts',
        },
        // Files written after Nitro lists the public ones (ADR-0005).
        ...['/sw.js', '/_shell.html'].map((route) => ({
          route,
          handler: './server/post-build-files.ts',
          env: 'prod' as const,
        })),
      ],
      routeRules: {
        '/**': { headers: { 'cross-origin-opener-policy': 'same-origin-allow-popups' } },
        '/sw.js': { headers: { 'cache-control': 'no-cache' } },
        '/manifest.webmanifest': { headers: { 'content-type': 'application/manifest+json' } },
      },
    }),
    tailwindcss(),
    // SPA mode only so the build writes /_shell.html, the service worker's
    // navigation fallback (ADR-0005). Routes still render only in the browser.
    tanstackStart({ spa: { enabled: true } }),
    viteReact(),
  ],
})

export default config
