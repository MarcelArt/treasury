import { existsSync } from 'node:fs'
import { generateSW } from 'workbox-build'

const publicDir = '.output/public'
if (!existsSync(`${publicDir}/_shell.html`)) {
  console.error(`build-sw: ${publicDir}/_shell.html is missing — is tanstackStart({ spa: { enabled: true } }) set?`)
  process.exit(1)
}
const { count, size, warnings } = await generateSW({
  globDirectory: publicDir,
  globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
  globIgnores: ['sw.js'],
  swDest: `${publicDir}/sw.js`,
  navigateFallback: '/_shell.html',
  navigateFallbackDenylist: [/^\/api\//, /^\/_serverFn\//],
  cleanupOutdatedCaches: true,
  clientsClaim: true,
  skipWaiting: false, // the page asks the waiting worker to take over (update toast)
  inlineWorkboxRuntime: true,
  sourcemap: false, // the server never serves a sw.js.map
  maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
})
warnings.forEach((w) => console.warn('build-sw:', w))
console.log(`build-sw: precached ${count} files (${(size / 1024).toFixed(0)} KiB)`)
