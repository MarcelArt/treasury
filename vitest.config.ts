import { defineConfig } from 'vitest/config'
import viteReact from '@vitejs/plugin-react'

// Kept apart from vite.config.ts so the Start, Nitro and devtools plugins
// stay out of tests. Only React and the tsconfig path aliases are reused.
export default defineConfig({
  plugins: [viteReact()],
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.{ts,mjs}', 'server/**/*.test.ts'],
    restoreMocks: true,
    // A fixed zone (UTC+7, no daylight saving) for tests of local dates and times.
    env: { TZ: 'Asia/Jakarta' },
  },
})
