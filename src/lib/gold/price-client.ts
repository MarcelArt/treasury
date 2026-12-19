import { goldPriceHistorySchema, goldPriceSnapshotSchema } from './schema'
import type { GoldPriceSnapshot } from './types'

export interface GoldPriceClient {
  fetchLatest(): Promise<GoldPriceSnapshot>
  /** Stored public snapshots for the history chart, oldest first. */
  fetchHistory(): Promise<GoldPriceSnapshot[]>
}

export function createHttpGoldPriceClient(
  fetchImpl: typeof fetch = (...args) => fetch(...args),
): GoldPriceClient {
  return {
    async fetchLatest(): Promise<GoldPriceSnapshot> {
      const response = await fetchImpl('/api/gold-prices/latest', {
        headers: { accept: 'application/json' },
      })
      if (!response.ok) {
        throw new Error(`Failed to fetch gold prices (HTTP ${response.status})`)
      }
      const json: unknown = await response.json()
      return goldPriceSnapshotSchema.parse(json)
    },

    async fetchHistory(): Promise<GoldPriceSnapshot[]> {
      const response = await fetchImpl('/api/gold-prices/history', {
        headers: { accept: 'application/json' },
      })
      if (!response.ok) {
        throw new Error(`Failed to fetch gold price history (HTTP ${response.status})`)
      }
      const json: unknown = await response.json()
      return goldPriceHistorySchema.parse(json).snapshots
    },
  }
}
