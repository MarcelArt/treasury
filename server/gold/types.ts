export type GoldPriceTable = Record<string, number>

export interface GoldBrandPriceMaps {
  antam: GoldPriceTable
  ubs: GoldPriceTable
}

export interface GoldPriceSnapshot {
  id: number
  retrievedAt: string
  sources: string[]
  buy: GoldBrandPriceMaps
  buyBack: GoldBrandPriceMaps
}
