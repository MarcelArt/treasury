import { useSyncExternalStore } from 'react'

function subscribe(listener: () => void): () => void {
  globalThis.addEventListener?.('online', listener)
  globalThis.addEventListener?.('offline', listener)
  return () => {
    globalThis.removeEventListener?.('online', listener)
    globalThis.removeEventListener?.('offline', listener)
  }
}

/** `navigator.onLine`, kept current by the window's online and offline events. */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, () => globalThis.navigator?.onLine ?? true, () => true)
}
