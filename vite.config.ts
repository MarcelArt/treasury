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
      routeRules: { '/**': { headers: { 'cross-origin-opener-policy': 'same-origin-allow-popups' } } },
    }),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
  ],
})

export default config
