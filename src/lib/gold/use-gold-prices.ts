import { useQuery } from '@tanstack/react-query'
import { useServices } from '#/lib/services'
import { goldPriceCache } from './price-cache'
import type { GoldPriceSnapshot } from './types'

export const GOLD_PRICES_QUERY_KEY = ['gold-prices', 'latest'] as const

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
