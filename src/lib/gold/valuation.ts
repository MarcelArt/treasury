import type {
  GoldBrand,
  GoldHolding,
  GoldHoldingValuation,
  GoldPortfolioSummary,
  GoldPriceSnapshot,
  GoldPriceTableRow,
} from './types'

export interface ResolvedBuyback {
  /** Current buyback value in hundredths (IDR × 100). */
  value: number
  /** 'exact' when weight matched a scraped denomination; 'extrapolated' when computed from 1g. */
  method: 'exact' | 'extrapolated'
}

/**
 * Formats a gram weight into its lookup key in scraped price maps:
 * `5.0 → "5"`, `0.5 → "0.5"`, `0.25 → "0.25"`, stripping trailing zeros cleanly.
 */
export function formatWeightKey(weightGrams: number): string {
  return Number(weightGrams.toFixed(4)).toString()
}

/**
 * Resolves the current buyback value in hundredths (IDR × 100) for a given brand
 * and weight: uses the exact scraped denomination first, falling back to
 * `weightGrams × 1g buyback` for custom weights.
 */
export function resolveBuybackPriceHundredths(
  brand: GoldBrand,
  weightGrams: number,
  snapshot: GoldPriceSnapshot | null,
): ResolvedBuyback | null {
  if (!snapshot) return null
  const table = snapshot.buyBack[brand]
  const exact = table[formatWeightKey(weightGrams)]
  if (typeof exact === 'number' && exact > 0) {
    return { value: Math.round(exact * 100), method: 'exact' }
  }
  const perGram = table['1']
  if (typeof perGram === 'number' && perGram > 0) {
    return { value: Math.round(weightGrams * perGram) * 100, method: 'extrapolated' }
  }
  return null
}

/** Evaluates a single holding's current buyback value and profit/loss against a price snapshot. */
export function evaluateHolding(holding: GoldHolding, snapshot: GoldPriceSnapshot | null): GoldHoldingValuation {
  const resolved = resolveBuybackPriceHundredths(holding.brand, holding.weightGrams, snapshot)
  if (!resolved) {
    return {
      holding,
      currentValue: null,
      method: null,
      profit: null,
      profitPercent: null,
    }
  }
  const currentValue = resolved.value
  const profit = currentValue - holding.buyPrice
  const profitPercent = holding.buyPrice > 0 ? (profit / holding.buyPrice) * 100 : 0
  return {
    holding,
    currentValue,
    method: resolved.method,
    profit,
    profitPercent,
  }
}

/**
 * Summarizes active (non-deleted) gold holdings into portfolio KPIs.
 * Rounds `totalWeightGrams` to 4 decimals to eliminate IEEE-754 drift.
 */
export function summarizeGoldPortfolio(
  holdings: readonly GoldHolding[],
  snapshot: GoldPriceSnapshot | null,
): GoldPortfolioSummary {
  const active = holdings.filter((h) => !h.deleted)
  const itemCount = active.length
  if (itemCount === 0) {
    return {
      itemCount: 0,
      totalWeightGrams: 0,
      totalInvested: 0,
      currentValue: 0,
      profit: 0,
      profitPercent: 0,
    }
  }

  const totalWeightGrams = Math.round(active.reduce((sum, h) => sum + h.weightGrams, 0) * 10_000) / 10_000
  const totalInvested = active.reduce((sum, h) => sum + h.buyPrice, 0)

  if (!snapshot) {
    return {
      itemCount,
      totalWeightGrams,
      totalInvested,
      currentValue: null,
      profit: null,
      profitPercent: null,
    }
  }

  let currentValue = 0
  for (const holding of active) {
    const resolved = resolveBuybackPriceHundredths(holding.brand, holding.weightGrams, snapshot)
    if (!resolved) {
      return {
        itemCount,
        totalWeightGrams,
        totalInvested,
        currentValue: null,
        profit: null,
        profitPercent: null,
      }
    }
    currentValue += resolved.value
  }

  const profit = currentValue - totalInvested
  const profitPercent = totalInvested > 0 ? (profit / totalInvested) * 100 : 0
  return {
    itemCount,
    totalWeightGrams,
    totalInvested,
    currentValue,
    profit,
    profitPercent,
  }
}

/**
 * Builds the sorted denomination price table for a brand (ascending by numeric
 * gram weight) with buy price, buyback price (in hundredths), and spread %.
 */
export function buildBrandPriceTable(brand: GoldBrand, snapshot: GoldPriceSnapshot | null): GoldPriceTableRow[] {
  if (!snapshot) return []
  const buyMap = snapshot.buy[brand]
  const buybackMap = snapshot.buyBack[brand]
  const keys = new Set([...Object.keys(buyMap), ...Object.keys(buybackMap)])

  const rows: GoldPriceTableRow[] = []
  for (const weightKey of keys) {
    const weightGrams = Number(weightKey)
    if (!Number.isFinite(weightGrams) || weightGrams <= 0) continue
    const buy = buyMap[weightKey] ?? 0
    const buyback = buybackMap[weightKey] ?? 0
    const spreadPercent = buy > 0 ? Math.abs(((buyback - buy) / buy) * 100) : 0
    rows.push({
      weightKey,
      weightGrams,
      buyPriceHundredths: Math.round(buy * 100),
      buybackPriceHundredths: Math.round(buyback * 100),
      spreadPercent,
    })
  }

  return rows.sort((a, b) => a.weightGrams - b.weightGrams)
}
