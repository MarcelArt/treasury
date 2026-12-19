/**
 * Gold holdings and scraped gold price snapshots.
 *
 * Monetary values (`buyPrice`, evaluated buyback values, profit) are stored as
 * integer hundredths (value × 100, ADR-0003) so holdings share `AmountText`,
 * `DecimalAmountInput`, and linked IDR wallet `Entry.amount` with zero unit
 * conversion.
 */

export const GOLD_BRANDS = ['antam', 'ubs'] as const
export type GoldBrand = (typeof GOLD_BRANDS)[number]

/** Common gram denominations offered as quick-picks in the Add/Edit form. */
export const STANDARD_GOLD_WEIGHTS = [0.1, 0.25, 0.5, 1, 2, 3, 5, 10, 25, 50, 100] as const

export interface GoldHolding {
  id: string
  brand: GoldBrand
  /** Positive gram weight (e.g. 0.5, 1, 5, 10), up to 4 decimal places. */
  weightGrams: number
  /** Total IDR paid, stored as positive integer × 100 (ADR-0003). */
  buyPrice: number
  /** ISO-8601 UTC timestamp; defaults to now on creation, backdatable, never in the future. */
  purchasedAt: string
  /** Optional trimmed note (0–200 chars), e.g. store or certificate reference. */
  note: string
  /** Linked IDR wallet expense entry id when recorded from a wallet; null when standalone. */
  linkedEntryId: string | null
  /** Tombstone (ADR-0002). */
  deleted: boolean
  createdAt: string
  updatedAt: string
}

export interface GoldPriceSnapshot {
  id: number
  retrievedAt: string
  sources: string[]
  buy: Record<GoldBrand, Record<string, number>>
  buyBack: Record<GoldBrand, Record<string, number>>
}

export interface GoldHoldingValuation {
  holding: GoldHolding
  /** Current buyback value in hundredths (IDR × 100), or null when prices are unavailable. */
  currentValue: number | null
  /** 'exact' when weight matched a scraped denomination; 'extrapolated' when computed from 1g. */
  method: 'exact' | 'extrapolated' | null
  /** `currentValue - holding.buyPrice` in hundredths, or null when prices are unavailable. */
  profit: number | null
  /** Percentage P/L relative to `holding.buyPrice`, or null when prices are unavailable. */
  profitPercent: number | null
}

export interface GoldPortfolioSummary {
  itemCount: number
  /** Sum of active holding weights rounded to 4 decimals. */
  totalWeightGrams: number
  /** Sum of active holding `buyPrice` values in hundredths. */
  totalInvested: number
  /** Sum of evaluated `currentValue` in hundredths; 0 when empty; null when unpriced. */
  currentValue: number | null
  /** `currentValue - totalInvested` in hundredths; 0 when empty; null when unpriced. */
  profit: number | null
  /** Percentage P/L relative to `totalInvested`; 0 when empty; null when unpriced. */
  profitPercent: number | null
}

export interface GoldPriceTableRow {
  weightKey: string
  weightGrams: number
  /** Buy (sell-to-customer) price in hundredths (IDR × 100). */
  buyPriceHundredths: number
  /** Buyback price in hundredths (IDR × 100). */
  buybackPriceHundredths: number
  /** Absolute percentage difference between buy and buyback relative to buy. */
  spreadPercent: number
}
