import { goldPriceSnapshotSchema } from './schema'
import type { GoldPriceSnapshot } from './types'

export const GOLD_PRICE_CACHE_KEY = 'treasury.goldPrices.latest'

/**
 * Device-local cache for the latest public gold price snapshot.
 * Tolerates blocked/full storage (private mode, sandboxed iframes) and
 * silently ignores corrupt or invalid JSON payloads.
 */
export const goldPriceCache = {
  read(): GoldPriceSnapshot | null {
    let raw: string | null
    try {
      raw = localStorage.getItem(GOLD_PRICE_CACHE_KEY)
    } catch {
      return null
    }
    if (raw === null) return null

    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      return null
    }

    const result = goldPriceSnapshotSchema.safeParse(parsed)
    return result.success ? result.data : null
  },

  write(snapshot: GoldPriceSnapshot): void {
    try {
      localStorage.setItem(GOLD_PRICE_CACHE_KEY, JSON.stringify(snapshot))
    } catch {
      // Storage is full or blocked: skip persisting without failing the fetch.
    }
  },

  clear(): void {
    try {
      localStorage.removeItem(GOLD_PRICE_CACHE_KEY)
    } catch {
      // Ignore storage errors.
    }
  },
}
