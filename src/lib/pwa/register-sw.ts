/**
 * Registers `/sw.js` (built by `scripts/build-sw.mjs`, ADR-0005). Production
 * browser builds only: dev and tests have no service worker. When a new
 * version is waiting, `showUpdateToast` gets a `reload` that hands control to
 * it and reloads the page once it has taken over. The waiting worker never
 * takes over by itself (`skipWaiting: false`).
 */
export async function registerServiceWorker(showUpdateToast: (reload: () => void) => void): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  // Imported here, never at the top: the root route's module also runs on the
  // server, where Node can't load workbox-window (CommonJS, no named exports).
  const { Workbox } = await import('workbox-window')
  const wb = new Workbox('/sw.js')
  wb.addEventListener('waiting', () => {
    showUpdateToast(() => {
      wb.addEventListener('controlling', () => window.location.reload())
      wb.messageSkipWaiting()
    })
  })
  void wb.register()

  // Browsers look for a new sw.js when a page is opened. An app left open
  // (often an installed one, resumed from the background) looks when it is
  // shown again.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') wb.update().catch(() => {})
  })
}
