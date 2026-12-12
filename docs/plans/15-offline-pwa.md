# 15 · Offline support and installable app (PWA)

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:**
- Treasury can be installed to the home screen as an app.
- After the first visit, it **opens and works fully offline**: every screen, recording entries, history, summary and backups.
- A Workbox service worker, built **after** `vite build`, precaches the app files and serves `/_shell.html` for any page ([ADR-0005](../adr/0005-nitro-with-client-only-rendering.md)).
- New versions show an "Update available" toast.
- The app asks the browser to keep its storage, which especially helps on iOS.

**Prerequisites:** [06](06-google-sign-in.md) (the stored session lets the app open without the network) and [08](08-entries.md) (the toasts and entry screens used in the checks). The icons are from [01](01-design-direction.md). It can land before or after steps 09–14; whatever screens exist at that point must work offline.

**Ends when:** a production build served by `node .output/server/index.mjs` reloads any route with DevTools set to Offline and shows the signed-in person's data, and Chrome offers to install it.

## Starting point

- `vite.config.ts` calls `tanstackStart()` with no options, and `nitro({ rollupConfig, routeRules })` (step 06 added the COOP rule).
- `package.json` `build` is `vite build`. The Nitro output goes to `.output/` (`.output/public` for static files, `.output/server/index.mjs` for the server).
- The `src/routes/__root.tsx` head has the favicon and apple-touch-icon (step 03), but no manifest.
- `public/icons/*.png` and `public/favicon.svg` come from step 01. The fonts are in `public/fonts/` (step 03).
- Facts verified in `node_modules/@tanstack/start-plugin-core/dist/esm/post-build.js` and `schema.js`:
  - `spa: { enabled: true }` prerenders `maskPath` `/`, with header `X-TSS_SHELL: true`, to the default `prerender.outputPath` `/_shell`, which is written as `_shell.html`.
  - This happens in a post-build hook that runs after the client and server bundles. That is why `vite-plugin-pwa` (which runs at `closeBundle`) can't see the file (TanStack/router#4988), and why Workbox runs as a separate command.

Files:

| Path | Change |
|---|---|
| `package.json` | dev dependencies `workbox-build`, `workbox-window`; script `build` |
| `vite.config.ts` | `tanstackStart({ spa: { enabled: true } })`; Nitro `routeRules` for `/sw.js` and the manifest |
| `scripts/build-sw.mjs` | **new** |
| `public/manifest.webmanifest` | **new** |
| `src/lib/pwa/register-sw.ts` | **new**: `registerServiceWorker()` |
| `src/lib/pwa/storage.ts` | **new**: `requestPersistentStorage()`, `isStoragePersisted()` |
| `src/features/settings/InstallSection.tsx` | **new**: install button or iOS instructions, plus storage status |
| `src/routes/__root.tsx` | **modify**: manifest link, iOS meta, call `registerServiceWorker()` once on the client |
| `src/features/auth/SignInScreen.tsx` | **modify**: call `requestPersistentStorage()` after a successful sign-in |
| `src/features/settings/SettingsScreen.tsx` | **modify**: add `InstallSection` |
| `src/lib/i18n/messages.{en,id}.ts` | **modify**: `pwa` section |

## Design

1. **Install** the Workbox packages:

```bash
npm install -D workbox-build workbox-window
```

   `workbox-window` is bundled into the client, which is fine for a dev dependency here because Vite bundles everything it imports.

2. **Build pipeline.**

```json
// package.json (modify)
{ "scripts": { "build": "vite build && node scripts/build-sw.mjs" } }
```

```ts
// vite.config.ts (modify) — only the changed calls
tanstackStart({ spa: { enabled: true } }),
nitro({
  rollupConfig: { external: [/^@sentry\//] },
  routeRules: {
    '/**': { headers: { 'cross-origin-opener-policy': 'same-origin-allow-popups' } },
    '/sw.js': { headers: { 'cache-control': 'no-cache' } },
    '/manifest.webmanifest': { headers: { 'content-type': 'application/manifest+json' } },
  },
}),
```

```js
// scripts/build-sw.mjs (new)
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
  skipWaiting: false,                 // the page asks the waiting worker to take over (update toast)
  inlineWorkboxRuntime: true,
  maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
})
warnings.forEach((w) => console.warn('build-sw:', w))
console.log(`build-sw: precached ${count} files (${(size / 1024).toFixed(0)} KiB)`)
```

   With `skipWaiting: false`, Workbox `generateSW` adds a `message` listener for `{ type: 'SKIP_WAITING' }`. A Done-when check below confirms this in the built `sw.js`. Google's sign-in script and the Drive API are **not** cached: sign-in and sync need the network by design.

3. **Manifest.** Copy the colours from `DESIGN.md`:

```json
// public/manifest.webmanifest (new)
{
  "name": "Treasury",
  "short_name": "Treasury",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "background_color": "<--color-bg light>",
  "theme_color": "<--color-accent or --color-bg light>",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

   In the root `head`, add `<link rel="manifest" href="/manifest.webmanifest">`, `<meta name="mobile-web-app-capable" content="yes">` and `<meta name="apple-mobile-web-app-status-bar-style" content="default">`.

4. **Registration and updates.** This runs only in production and only in the browser.

```ts
// src/lib/pwa/register-sw.ts (new)
import { Workbox } from 'workbox-window'

export function registerServiceWorker(showUpdateToast: (reload: () => void) => void): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const wb = new Workbox('/sw.js')
  wb.addEventListener('waiting', () => {
    showUpdateToast(() => {
      wb.addEventListener('controlling', () => window.location.reload())
      wb.messageSkipWaiting()
    })
  })
  void wb.register()
}
```

   `__root.tsx` calls `registerServiceWorker` from a `useEffect` in a small client component. It passes a callback that shows the step-08 toast: "Update available", with the action "Reload". The toast must not time out.

5. **Storage that lasts.**
   - `requestPersistentStorage()` calls `navigator.storage?.persist?.()` and ignores failures. It runs once after the first successful sign-in.
   - `InstallSection` shows "Storage: kept by the browser" or "Storage: may be cleared if the device is low on space", based on `navigator.storage.persisted()`.
   - On iOS Safari, when not installed (`!navigator.standalone`), it explains Share → Add to Home Screen and why: installing protects the data from Safari's 7-day clean-up.
   - On Chromium it captures `beforeinstallprompt` and shows an **Install Treasury** button that calls `event.prompt()`.

## Tests

| File | Setup → action → expected |
|---|---|
| `src/lib/pwa/register-sw.test.ts` (**new**; `vi.mock('workbox-window')`) | (a) `import.meta.env.PROD` false (the Vitest default) → `Workbox` is never constructed. (b) With `vi.stubEnv('PROD', true)` and `navigator.serviceWorker` stubbed → it is constructed with `/sw.js` and `register()` is called. (c) Fire the mocked `waiting` listener → `showUpdateToast` receives a function. Calling it → `messageSkipWaiting` is called. |
| `src/features/settings/InstallSection.test.tsx` (**new**) | (a) Dispatch a `beforeinstallprompt` event with a mocked `prompt` → the "Install Treasury" button appears, and clicking it calls `prompt`. (b) An iPhone Safari user agent with `navigator.standalone = false` → the Add-to-Home-Screen instructions. (c) `navigator.storage.persisted` resolves true → "kept by the browser". |

```bash
npm test
```

**Build checks** (these are the acceptance gate for the service worker):

```bash
npm run build
```

```bash
ls .output/public/_shell.html .output/public/sw.js .output/public/manifest.webmanifest
```

```bash
grep -c 'SKIP_WAITING' .output/public/sw.js
```

```bash
node .output/server/index.mjs
```

**Manual checks** in Chrome at `http://localhost:3000`:
1. Sign in and add a wallet and an entry. DevTools → Application → Service workers shows `sw.js` as activated, and Cache Storage lists the precache with `_shell.html`.
2. Tick **Offline** in DevTools → Network and reload `/`, then a wallet's page `/wallets/<id>`. The app loads, the entry is listed, and the sync indicator says Offline (once step 13 has landed). If step 10 has landed, also reload `/history?type=expense`.
3. Still offline, add an entry and reload: it is still there.
4. The address bar shows the install icon, and Application → Manifest has no errors.
5. Rebuild after a small text change and restart the server. The open tab shows "Update available"; tap Reload and the new text appears.

## Done when

1. `npm run build` produces `_shell.html`, `sw.js` (with the `SKIP_WAITING` handler) and the manifest in `.output/public`. The build fails loudly if `_shell.html` is missing.
2. After one online visit and sign-in, every existing route opens offline (including deep links), and every feature that uses only the local copy works offline: recording, editing, and, once their steps land, history, summary, tags and backup.
3. The app is installable: it has a valid manifest and icons, an install button on Chromium, and instructions on iOS.
4. A new deployment shows an "Update available" toast and switches over only when tapped.
5. The app asks for persistent storage after sign-in and shows the result in Settings.
6. `npm test` and `npm run typecheck` pass.
