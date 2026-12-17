import { afterEach, describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { DESKTOP_QUERY, TABLET_QUERY, useIsDesktop, useIsTablet, useViewportTier } from './use-is-tablet'

const originalMatchMedia = window.matchMedia

function mockViewportWidth(initialWidth: number) {
  let width = initialWidth
  const listenersByQuery = new Map<string, Set<() => void>>()

  const matchesQuery = (query: string) => {
    const match = /\(min-width:\s*(\d+)px\)/.exec(query)
    if (!match) return false
    return width >= Number(match[1])
  }

  window.matchMedia = (query: string) => {
    if (!listenersByQuery.has(query)) listenersByQuery.set(query, new Set())
    const listeners = listenersByQuery.get(query)!
    return {
      get matches() {
        return matchesQuery(query)
      },
      media: query,
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    } as unknown as MediaQueryList
  }

  return (nextWidth: number) => {
    width = nextWidth
    for (const listeners of listenersByQuery.values()) {
      for (const listener of listeners) listener()
    }
  }
}

afterEach(() => {
  window.matchMedia = originalMatchMedia
})

describe('viewport tier hooks', () => {
  it('reports phone below 768px', () => {
    mockViewportWidth(390)

    const { result } = renderHook(() => ({
      isTablet: useIsTablet(),
      isDesktop: useIsDesktop(),
      tier: useViewportTier(),
    }))

    expect(result.current).toEqual({
      isTablet: false,
      isDesktop: false,
      tier: 'phone',
    })
  })

  it('reports tablet between 768px and 1023px', () => {
    mockViewportWidth(800)

    const { result } = renderHook(() => ({
      isTablet: useIsTablet(),
      isDesktop: useIsDesktop(),
      tier: useViewportTier(),
    }))

    expect(result.current).toEqual({
      isTablet: true,
      isDesktop: false,
      tier: 'tablet',
    })
  })

  it('reports desktop at 1024px and above', () => {
    mockViewportWidth(1280)

    const { result } = renderHook(() => ({
      isTablet: useIsTablet(),
      isDesktop: useIsDesktop(),
      tier: useViewportTier(),
    }))

    expect(result.current).toEqual({
      isTablet: true,
      isDesktop: true,
      tier: 'desktop',
    })
  })

  it('updates reactively when viewport crosses breakpoints', () => {
    const setWidth = mockViewportWidth(390)
    expect(TABLET_QUERY).toBe('(min-width: 768px)')
    expect(DESKTOP_QUERY).toBe('(min-width: 1024px)')

    const { result } = renderHook(() => useViewportTier())
    expect(result.current).toBe('phone')

    act(() => setWidth(800))
    expect(result.current).toBe('tablet')

    act(() => setWidth(1280))
    expect(result.current).toBe('desktop')

    act(() => setWidth(600))
    expect(result.current).toBe('phone')
  })
})
