import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useServices } from '#/lib/services'
import { goldHistoryCache } from './history'
import { goldPriceCache } from './price-cache'
import type { GoldPriceSnapshot } from './types'

export const GOLD_PRICES_QUERY_KEY = ['gold-prices', 'latest'] as const
export const GOLD_HISTORY_QUERY_KEY = ['gold-prices', 'history'] as const

export interface UseGoldPriceHistoryResult {
  /** Oldest first; null until the first response or a cached copy is available. */
  snapshots: GoldPriceSnapshot[] | null
  isOfflineFallback: boolean
  isLoading: boolean
  isFetching: boolean
  error: Error | null
  refetch: () => Promise<unknown>
}

/**
 * Fetches the public price history for the Gold chart, keeps the last response
 * on this device, and falls back to it while offline or when the request fails.
 */
export function useGoldPriceHistory(): UseGoldPriceHistoryResult {
  const { goldPrices } = useServices()
  const query = useQuery({
    queryKey: GOLD_HISTORY_QUERY_KEY,
    queryFn: async () => {
      const snapshots = await goldPrices.fetchHistory()
      goldHistoryCache.write(snapshots)
      return snapshots
    },
    staleTime: 5 * 60_000,
    retry: 1,
  })

  const live = query.data ?? null
  // The cached copy can be large: parse it once, and only while there is no live data.
  const cached = useMemo(() => (live ? null : goldHistoryCache.read()), [live])
  const snapshots = live ?? cached
  return {
    snapshots,
    isOfflineFallback: live === null && snapshots !== null && (query.isError || query.isPaused),
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    refetch: query.refetch,
  }
}

export interface UseLatestGoldPriceResult {
  snapshot: GoldPriceSnapshot | null
  isOfflineFallback: boolean
  isLoading: boolean
  isFetching: boolean
  error: Error | null
  refetch: () => Promise<unknown>
}

/**
 * Fetches the latest public gold price snapshot through `AppServices.goldPrices`,
 * caches valid responses per device in `localStorage`, and falls back to the
 * cached snapshot whenever the query is loading or errored offline.
 */
export function useLatestGoldPrice(): UseLatestGoldPriceResult {
  const { goldPrices } = useServices()
  const query = useQuery({
    queryKey: GOLD_PRICES_QUERY_KEY,
    queryFn: async () => {
      const snapshot = await goldPrices.fetchLatest()
      goldPriceCache.write(snapshot)
      return snapshot
    },
    staleTime: 5 * 60_000,
    retry: 1,
  })

  const live = query.data ?? null
  const cached = live ? null : goldPriceCache.read()
  const snapshot = live ?? cached
  const isOfflineFallback = snapshot !== null && (query.isError || query.isPaused)

  return {
    snapshot,
    isOfflineFallback,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    refetch: query.refetch,
  }
}
