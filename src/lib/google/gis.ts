/** The Google Identity Services library (ADR-0001). */
export const GIS_SRC = 'https://accounts.google.com/gsi/client'

let loading: Promise<void> | null = null

function isLoaded(): boolean {
  return typeof google !== 'undefined' && typeof google.accounts?.oauth2?.initTokenClient === 'function'
}

/**
 * Adds the GIS script tag once and caches the promise. It rejects when the
 * device is offline or the script fails to load; a later call tries again.
 */
export function loadGis(): Promise<void> {
  if (isLoaded()) return Promise.resolve()
  if (loading) return loading
  if (globalThis.navigator?.onLine === false) return Promise.reject(new Error('Offline: cannot load Google sign-in'))

  loading = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = GIS_SRC
    script.async = true
    script.onload = () => (isLoaded() ? resolve() : fail())
    script.onerror = fail
    document.head.appendChild(script)

    function fail() {
      loading = null
      script.remove()
      reject(new Error('Could not load Google sign-in'))
    }
  })
  return loading
}
