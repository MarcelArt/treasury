import { z } from 'zod'
import { GOLD_HISTORY_RANGES } from '#/lib/gold/history'
import { GOLD_BRANDS } from '#/lib/gold/types'

export const GOLD_CHART_VIEWS = ['value', 'price'] as const
export type GoldChartView = (typeof GOLD_CHART_VIEWS)[number]

export const goldSearchSchema = z.object({
  /** Opens that brand's price list (Home's Gold prices shortcut links here). */
  prices: z.enum(GOLD_BRANDS).optional().catch(undefined),
  /** History chart: the person's gold value, or a brand's price per gram. Unset → value when holdings exist. */
  chart: z.enum(GOLD_CHART_VIEWS).optional().catch(undefined),
  /** History chart range. Unset → 3m. */
  range: z.enum(GOLD_HISTORY_RANGES).optional().catch(undefined),
  /** Brand for the price per gram chart. Unset → antam. */
  brand: z.enum(GOLD_BRANDS).optional().catch(undefined),
})

export type GoldSearch = z.infer<typeof goldSearchSchema>

/** Drops unset fields so URLs stay minimal. */
export function cleanGoldSearch(search: GoldSearch): GoldSearch {
  const next: GoldSearch = {}
  if (search.prices) next.prices = search.prices
  if (search.chart) next.chart = search.chart
  if (search.range) next.range = search.range
  if (search.brand) next.brand = search.brand
  return next
}
