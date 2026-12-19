import { describe, expect, it } from 'vitest'
import type { GoldHolding, GoldPriceSnapshot } from './types'
import {
  buildBrandPriceTable,
  evaluateHolding,
  formatWeightKey,
  resolveBuybackPriceHundredths,
  summarizeGoldPortfolio,
} from './valuation'

const T0 = '2026-01-15T12:00:00.000Z'

const SNAPSHOT: GoldPriceSnapshot = {
  id: 1,
  retrievedAt: T0,
  sources: ['https://harga-emas.org'],
  buy: {
    antam: {
      '10': 16_000_000,
      '0.5': 875_000,
      '2': 3_240_000,
      '1': 1_650_000,
      '0.25': 450_000,
      '0.1': 200_000,
    },
    ubs: {
      '5': 7_950_000,
      '1': 1_620_000,
      '0.5': 850_000,
    },
  },
  buyBack: {
    antam: {
      '10': 15_500_000,
      '0.5': 775_000,
      '2': 3_100_000,
      '1': 1_550_000,
      '0.25': 387_500,
      '0.1': 155_000,
    },
    ubs: {
      '5': 7_550_000,
      '1': 1_510_000,
      '0.5': 755_000,
    },
  },
}

function makeHolding(overrides: Partial<GoldHolding> = {}): GoldHolding {
  return {
    id: 'g-1',
    brand: 'antam',
    weightGrams: 1,
    buyPrice: 1_500_000_00,
    purchasedAt: T0,
    note: '',
    linkedEntryId: null,
    deleted: false,
    createdAt: T0,
    updatedAt: T0,
    ...overrides,
  }
}

describe('formatWeightKey', () => {
  it('strips trailing zeros cleanly', () => {
    expect(formatWeightKey(5.0)).toBe('5')
    expect(formatWeightKey(0.5)).toBe('0.5')
    expect(formatWeightKey(0.25)).toBe('0.25')
    expect(formatWeightKey(1.2500)).toBe('1.25')
    expect(formatWeightKey(0.1234)).toBe('0.1234')
  })
})

describe('resolveBuybackPriceHundredths', () => {
  it('returns exact scraped buyback × 100 for standard denominations', () => {
    expect(resolveBuybackPriceHundredths('ubs', 5, SNAPSHOT)).toEqual({
      value: 7_550_000_00,
      method: 'exact',
    })
  })

  it('extrapolates from 1g buyback for custom weights', () => {
    expect(resolveBuybackPriceHundredths('antam', 1.5, SNAPSHOT)).toEqual({
      value: Math.round(1.5 * 1_550_000) * 100,
      method: 'extrapolated',
    })
  })

  it('returns null without throwing when snapshot is null or lacks 1g price', () => {
    expect(resolveBuybackPriceHundredths('antam', 1, null)).toBeNull()
    const emptySnapshot: GoldPriceSnapshot = {
      ...SNAPSHOT,
      buyBack: { antam: {}, ubs: {} },
    }
    expect(resolveBuybackPriceHundredths('antam', 1.5, emptySnapshot)).toBeNull()
  })
})

describe('evaluateHolding', () => {
  it('computes currentValue, profit, and profitPercent for profit and loss', () => {
    const profitable = evaluateHolding(makeHolding({ brand: 'ubs', weightGrams: 5, buyPrice: 7_000_000_00 }), SNAPSHOT)
    expect(profitable.method).toBe('exact')
    expect(profitable.currentValue).toBe(7_550_000_00)
    expect(profitable.profit).toBe(550_000_00)
    expect(profitable.profitPercent).toBeCloseTo((550_000_00 / 7_000_000_00) * 100, 6)

    const loss = evaluateHolding(makeHolding({ brand: 'antam', weightGrams: 1.5, buyPrice: 2_500_000_00 }), SNAPSHOT)
    expect(loss.method).toBe('extrapolated')
    expect(loss.currentValue).toBe(2_325_000_00)
    expect(loss.profit).toBe(-175_000_00)
    expect(loss.profitPercent).toBeCloseTo(-7, 6)
  })

  it('returns null valuation fields when snapshot is null', () => {
    const holding = makeHolding()
    expect(evaluateHolding(holding, null)).toEqual({
      holding,
      currentValue: null,
      method: null,
      profit: null,
      profitPercent: null,
    })
  })
})

describe('summarizeGoldPortfolio', () => {
  it('returns zeroes for an empty portfolio (even when snapshot is null)', () => {
    expect(summarizeGoldPortfolio([], null)).toEqual({
      itemCount: 0,
      totalWeightGrams: 0,
      totalInvested: 0,
      currentValue: 0,
      profit: 0,
      profitPercent: 0,
    })
  })

  it('eliminates IEEE-754 drift (0.1g + 0.2g = 0.3g), ignores tombstones, and computes exact P/L', () => {
    const holdings = [
      makeHolding({ id: 'g-1', brand: 'antam', weightGrams: 0.1, buyPrice: 140_000_00 }),
      makeHolding({ id: 'g-2', brand: 'antam', weightGrams: 0.2, buyPrice: 300_000_00 }),
      makeHolding({ id: 'g-deleted', brand: 'ubs', weightGrams: 10, buyPrice: 15_000_000_00, deleted: true }),
    ]

    const summary = summarizeGoldPortfolio(holdings, SNAPSHOT)
    // 0.1g exact = 155,000 * 100; 0.2g extrapolated = Math.round(0.2 * 1,550,000) * 100 = 310,000 * 100
    const expectedCurrent = 155_000_00 + 310_000_00
    const expectedInvested = 440_000_00
    const expectedProfit = expectedCurrent - expectedInvested

    expect(summary.itemCount).toBe(2)
    expect(summary.totalWeightGrams).toBe(0.3)
    expect(summary.totalInvested).toBe(expectedInvested)
    expect(summary.currentValue).toBe(expectedCurrent)
    expect(summary.profit).toBe(expectedProfit)
    expect(summary.profitPercent).toBeCloseTo((expectedProfit / expectedInvested) * 100, 6)
  })

  it('returns null currentValue/profit when snapshot is null and active holdings exist', () => {
    const holdings = [makeHolding({ weightGrams: 2, buyPrice: 3_000_000_00 })]
    expect(summarizeGoldPortfolio(holdings, null)).toEqual({
      itemCount: 1,
      totalWeightGrams: 2,
      totalInvested: 3_000_000_00,
      currentValue: null,
      profit: null,
      profitPercent: null,
    })
  })
})

describe('buildBrandPriceTable', () => {
  it('sorts weights numerically ascending and computes spread %', () => {
    const rows = buildBrandPriceTable('antam', SNAPSHOT)
    expect(rows.map((r) => r.weightGrams)).toEqual([0.1, 0.25, 0.5, 1, 2, 10])
    expect(rows.map((r) => r.weightKey)).toEqual(['0.1', '0.25', '0.5', '1', '2', '10'])

    const oneGram = rows.find((r) => r.weightKey === '1')
    expect(oneGram).toEqual({
      weightKey: '1',
      weightGrams: 1,
      buyPriceHundredths: 1_650_000_00,
      buybackPriceHundredths: 1_550_000_00,
      spreadPercent: Math.abs(((1_550_000 - 1_650_000) / 1_650_000) * 100),
    })
  })

  it('returns empty array when snapshot is null', () => {
    expect(buildBrandPriceTable('antam', null)).toEqual([])
  })
})
