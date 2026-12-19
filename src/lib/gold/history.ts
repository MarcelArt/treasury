import { goldPriceHistorySchema } from './schema'
import type { GoldBrand, GoldHolding, GoldPriceSnapshot } from './types'
import { resolveBuybackPriceHundredths } from './valuation'

export const GOLD_HISTORY_RANGES = ['1w', '1m', '3m', '1y', 'all'] as const
export type GoldHistoryRange = (typeof GOLD_HISTORY_RANGES)[number]

const DAY_MS = 24 * 60 * 60 * 1000
const RANGE_DAYS: Record<Exclude<GoldHistoryRange, 'all'>, number> = { '1w': 7, '1m': 30, '3m': 91, '1y': 365 }

/** One point of the person's gold value over time. Money in hundredths (ADR-0003). */
export interface GoldValuePoint {
  /** Epoch ms of the price snapshot. */
  at: number
  /** Buyback value of the holdings owned at `at`, or null when a price was missing. */
  value: number | null
  /** What those holdings cost. */
  invested: number
}

/** One point of a brand's public per-gram price. Money in hundredths (ADR-0003). */
export interface GoldPricePoint {
  at: number
  buy: number | null
  buyback: number | null
}

/**
 * The person's gold value at every snapshot: each active holding counts from the
 * first snapshot at or after it was purchased, or from the first snapshot when
 * it was bought before price history begins. Snapshots before the earliest
 * purchase are left out, so the line never starts with a stretch of zeros.
 */
export function goldValueSeries(
  holdings: readonly GoldHolding[],
  snapshots: readonly GoldPriceSnapshot[],
): GoldValuePoint[] {
  const active = holdings
    .filter((h) => !h.deleted)
    .map((h) => ({ holding: h, purchasedMs: Date.parse(h.purchasedAt) }))
    .sort((a, b) => a.purchasedMs - b.purchasedMs)
  if (active.length === 0 || snapshots.length === 0) return []

  const firstAt = Date.parse(snapshots[0].retrievedAt)
  const points: GoldValuePoint[] = []
  for (const snapshot of snapshots) {
    const at = Date.parse(snapshot.retrievedAt)
    const owned = active.filter(({ purchasedMs }) => purchasedMs <= at || purchasedMs < firstAt)
    if (owned.length === 0) continue

    let value: number | null = 0
    let invested = 0
    for (const { holding } of owned) {
      invested += holding.buyPrice
      const resolved = resolveBuybackPriceHundredths(holding.brand, holding.weightGrams, snapshot)
      value = resolved && value !== null ? value + resolved.value : null
    }
    points.push({ at, value, invested })
  }
  return points
}

/** A brand's 1g buy and buyback price at every snapshot, in hundredths. */
export function pricePerGramSeries(snapshots: readonly GoldPriceSnapshot[], brand: GoldBrand): GoldPricePoint[] {
  const perGram = (table: Record<string, number>) => {
    const value = table['1']
    return typeof value === 'number' && value > 0 ? Math.round(value * 100) : null
  }
  return snapshots.map((snapshot) => ({
    at: Date.parse(snapshot.retrievedAt),
    buy: perGram(snapshot.buy[brand]),
    buyback: perGram(snapshot.buyBack[brand]),
  }))
}

/** Points inside the range ending at `now`; `all` keeps everything. */
export function pointsInRange<T extends { at: number }>(points: readonly T[], range: GoldHistoryRange, now: number): T[] {
  if (range === 'all') return [...points]
  const since = now - RANGE_DAYS[range] * DAY_MS
  return points.filter((p) => p.at >= since)
}

export const GOLD_HISTORY_CACHE_KEY = 'treasury.goldPrices.history'

/**
 * Device-local copy of the last price history response, so the chart still
 * draws offline. Same tolerance for blocked storage and bad JSON as
 * `goldPriceCache`.
 */
export const goldHistoryCache = {
  read(): GoldPriceSnapshot[] | null {
    let raw: string | null
    try {
      raw = localStorage.getItem(GOLD_HISTORY_CACHE_KEY)
    } catch {
      return null
    }
    if (raw === null) return null
    try {
      const result = goldPriceHistorySchema.safeParse(JSON.parse(raw))
      return result.success ? result.data.snapshots : null
    } catch {
      return null
    }
  },

  write(snapshots: readonly GoldPriceSnapshot[]): void {
    try {
      localStorage.setItem(GOLD_HISTORY_CACHE_KEY, JSON.stringify({ snapshots }))
    } catch {
      // Storage is full or blocked: the chart redraws from the network next time.
    }
  },
}
