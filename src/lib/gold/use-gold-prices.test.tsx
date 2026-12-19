import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ServicesProvider } from '#/lib/services'
import { makeGoldPriceSnapshot } from '#/test/factories'
import { FakeGoldPriceClient } from '#/test/fakes/fake-gold-price'
import { createFakeServices } from '#/test/services'
import { GOLD_PRICE_CACHE_KEY, goldPriceCache } from './price-cache'
import { createHttpGoldPriceClient } from './price-client'
import { useLatestGoldPrice } from './use-gold-prices'

function makeWrapper(goldPrices: FakeGoldPriceClient) {
  const { services } = createFakeServices({ goldPrices })
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retryDelay: 0,
      },
    },
  })
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <ServicesProvider services={services}>
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      </ServicesProvider>
    )
  }
}

describe('createHttpGoldPriceClient', () => {
  it('fetches and validates the latest snapshot from /api/gold-prices/latest', async () => {
    const expected = makeGoldPriceSnapshot()
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify(expected), { status: 200, headers: { 'content-type': 'application/json' } }),
    )
    const client = createHttpGoldPriceClient(fetchMock as unknown as typeof fetch)

    await expect(client.fetchLatest()).resolves.toEqual(expected)
    expect(fetchMock).toHaveBeenCalledWith('/api/gold-prices/latest', { headers: { accept: 'application/json' } })
  })

  it('throws on non-2xx responses or invalid payloads', async () => {
    const unavailable = createHttpGoldPriceClient(
      vi.fn(async () => new Response('Unavailable', { status: 503 })) as unknown as typeof fetch,
    )
    await expect(unavailable.fetchLatest()).rejects.toThrow('HTTP 503')

    const badPayload = createHttpGoldPriceClient(
      vi.fn(async () => new Response(JSON.stringify({ invalid: true }), { status: 200 })) as unknown as typeof fetch,
    )
    await expect(badPayload.fetchLatest()).rejects.toThrow()
  })
})

describe('useLatestGoldPrice', () => {
  it('fetches live prices, persists them to cache, and returns isOfflineFallback false', async () => {
    const live = makeGoldPriceSnapshot({ id: 42 })
    const client = new FakeGoldPriceClient(live)

    const { result } = renderHook(() => useLatestGoldPrice(), { wrapper: makeWrapper(client) })

    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.snapshot).toEqual(live)
    expect(result.current.isOfflineFallback).toBe(false)
    expect(result.current.error).toBeNull()
    expect(goldPriceCache.read()).toEqual(live)

    // Manual refetch picks up newer snapshot and refreshes cache
    const newer = makeGoldPriceSnapshot({ id: 43, retrievedAt: '2026-01-16T00:00:00.000Z' })
    client.nextResult = newer
    await act(async () => {
      await result.current.refetch()
    })
    await waitFor(() => expect(result.current.snapshot).toEqual(newer))
    expect(client.calls).toBe(2)
    expect(goldPriceCache.read()).toEqual(newer)
  })

  it('serves the cached snapshot with isOfflineFallback true when fetching fails offline after a prior fetch', async () => {
    const cached = makeGoldPriceSnapshot({ id: 10 })
    goldPriceCache.write(cached)
    const client = new FakeGoldPriceClient(new Error('Network offline'))

    const { result } = renderHook(() => useLatestGoldPrice(), { wrapper: makeWrapper(client) })

    // Immediately serves the cached snapshot while fetching
    expect(result.current.snapshot).toEqual(cached)

    await waitFor(() => expect(result.current.error).toBeInstanceOf(Error))
    expect(result.current.snapshot).toEqual(cached)
    expect(result.current.isOfflineFallback).toBe(true)
  })

  it('ignores corrupt cache JSON safely when offline with no valid cache', async () => {
    localStorage.setItem(GOLD_PRICE_CACHE_KEY, '{corrupt')
    const client = new FakeGoldPriceClient(new Error('Network offline'))

    const { result } = renderHook(() => useLatestGoldPrice(), { wrapper: makeWrapper(client) })

    await waitFor(() => expect(result.current.error).toBeInstanceOf(Error))
    expect(result.current.snapshot).toBeNull()
    expect(result.current.isOfflineFallback).toBe(false)
  })
})
