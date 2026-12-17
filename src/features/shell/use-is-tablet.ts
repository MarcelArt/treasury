import { useCallback, useSyncExternalStore } from 'react'

export const TABLET_QUERY = '(min-width: 768px)'
export const DESKTOP_QUERY = '(min-width: 1024px)'
export type ViewportTier = 'phone' | 'tablet' | 'desktop'

function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (listener: () => void) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', listener)
      return () => media.removeEventListener('change', listener)
    },
    [query],
  )

  const getSnapshot = useCallback(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches,
    [query],
  )

  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}

/** True from the `md` breakpoint (768px) up, where screens switch from phone layout to Dialog/Table. */
export function useIsTablet(): boolean {
  return useMediaQuery(TABLET_QUERY)
}

/** True from the `lg` breakpoint (1024px) up, where the expanded collapsible sidebar renders. */
export function useIsDesktop(): boolean {
  return useMediaQuery(DESKTOP_QUERY)
}

/** Three-tier viewport classification: phone (< 768px), tablet (768–1023px), desktop (>= 1024px). */
export function useViewportTier(): ViewportTier {
  const isTablet = useIsTablet()
  const isDesktop = useIsDesktop()
  if (isDesktop) return 'desktop'
  if (isTablet) return 'tablet'
  return 'phone'
}
