import { useSyncExternalStore } from 'react'

export const TABLET_QUERY = '(min-width: 768px)'

function subscribe(listener: () => void): () => void {
  const media = window.matchMedia(TABLET_QUERY)
  media.addEventListener('change', listener)
  return () => media.removeEventListener('change', listener)
}

function getSnapshot(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(TABLET_QUERY).matches
}

/** True from the `md` breakpoint (768px) up, where screens split into a list and a side pane. */
export function useIsTablet(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}
