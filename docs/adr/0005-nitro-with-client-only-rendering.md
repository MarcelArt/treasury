# Keep the Nitro server, render routes only in the browser, build the service worker after Vite

Treasury keeps TanStack Start's Nitro Node server (deployed in Docker behind a Cloudflare tunnel) so server features can be added later, but sets `defaultSsr: false` in `src/start.ts`. The server sends the document shell; every route's `beforeLoad`, loader and component run only in the browser, where the IndexedDB ledger and the Google token live.

SPA mode (`tanstackStart({ spa: { enabled: true } })`) is also on, only so the build writes a path-independent `/_shell.html` into `.output/public`. A post-build script (`scripts/build-sw.mjs`) runs Workbox `generateSW` over `.output/public` and uses `/_shell.html` as the navigation fallback, which makes the app open offline.

## Why

- `vite-plugin-pwa` (and similar plugins) generate the service worker at `closeBundle`, before Start writes `_shell.html` in its post-build hook, and they target the wrong Vite environment for Start (TanStack/router#4988, still open). Running Workbox after `vite build` avoids both problems.
- Server-rendering screens would require the ledger on the server, which the product forbids.

## Consequences

- The production build command is `vite build && node scripts/build-sw.mjs`.
- Future server routes must be listed in the service worker's `navigateFallbackDenylist` (already `/api/` and `/_serverFn/`).
- Nitro serves `.output/public` from a file list it embeds when it bundles the server, and both `_shell.html` and `sw.js` are written after that. A production-only Nitro handler, `server/post-build-files.ts`, serves those two files from disk; without it they answer 404.
