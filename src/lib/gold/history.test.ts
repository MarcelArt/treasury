import { describe, expect, it } from 'vitest'
import { makeGoldHolding, makeGoldPriceSnapshot } from '#/test/factories'
import { goldHistoryCache, goldValueSeries, pointsInRange, pricePerGramSeries } from './history'

const day = (d: string) => `2026-12-${d}T05:00:00.000Z`

function snap(id: number, retrievedAt: string, antamBuyback1g: number) {
  return makeGoldPriceSnapshot({
    id,
    retrievedAt,
    buy: { antam: { '1': antamBuyback1g + 100_000 }, ubs: { '1': 1_700_000 } },
    buyBack: { antam: { '1': antamBuyback1g }, ubs: {} },
  })
}

describe('goldValueSeries', () => {
  const snapshots = [snap(1, day('10'), 2_000_000), snap(2, day('12'), 2_100_000), snap(3, day('14'), 2_200_000)]

  it('counts holdings bought before price history began from the first snapshot', () => {
    const holding = makeGoldHolding({ brand: 'antam', weightGrams: 2, buyPrice: 3_800_000_00, purchasedAt: '2026-06-01T00:00:00.000Z' })
    expect(goldValueSeries([holding], snapshots)).toEqual([
      { at: Date.parse(day('10')), value: 4_000_000_00, invested: 3_800_000_00 },
      { at: Date.parse(day('12')), value: 4_200_000_00, invested: 3_800_000_00 },
      { at: Date.parse(day('14')), value: 4_400_000_00, invested: 3_800_000_00 },
    ])
  })

  it('adds a later purchase from the snapshot after it and skips earlier empty snapshots', () => {
    const later = makeGoldHolding({ id: 'g2', brand: 'antam', weightGrams: 1, buyPrice: 2_150_000_00, purchasedAt: '2026-12-11T00:00:00.000Z' })
    expect(goldValueSeries([later], snapshots).map((p) => p.at)).toEqual([Date.parse(day('12')), Date.parse(day('14'))])
  })

  it('leaves the value empty when a price is missing, and ignores deleted holdings', () => {
    const ubs = makeGoldHolding({ id: 'g3', brand: 'ubs', weightGrams: 1, buyPrice: 100, purchasedAt: '2026-01-01T00:00:00.000Z' })
    const deleted = makeGoldHolding({ id: 'g4', deleted: true, purchasedAt: '2026-01-01T00:00:00.000Z' })
    const points = goldValueSeries([ubs, deleted], snapshots)
    expect(points.every((p) => p.value === null && p.invested === 100)).toBe(true)
  })
})

describe('pricePerGramSeries', () => {
  it('reads the 1g buy and buyback price in hundredths', () => {
    expect(pricePerGramSeries([snap(1, day('10'), 2_000_000)], 'antam')).toEqual([
      { at: Date.parse(day('10')), buy: 2_100_000_00, buyback: 2_000_000_00 },
    ])
    expect(pricePerGramSeries([snap(1, day('10'), 2_000_000)], 'ubs')[0].buyback).toBeNull()
  })
})

describe('pointsInRange', () => {
  it('keeps points inside the range and everything for all', () => {
    const now = Date.parse('2026-12-19T00:00:00.000Z')
    const points = [{ at: Date.parse('2026-11-01T00:00:00.000Z') }, { at: Date.parse('2026-12-15T00:00:00.000Z') }]
    expect(pointsInRange(points, '1w', now)).toEqual([points[1]])
    expect(pointsInRange(points, '3m', now)).toEqual(points)
    expect(pointsInRange(points, 'all', now)).toEqual(points)
  })
})

describe('goldHistoryCache', () => {
  it('round-trips snapshots and ignores corrupt data', () => {
    const snapshots = [snap(1, day('10'), 2_000_000)]
    goldHistoryCache.write(snapshots)
    expect(goldHistoryCache.read()).toEqual(snapshots)
    localStorage.setItem('treasury.goldPrices.history', '{oops')
    expect(goldHistoryCache.read()).toBeNull()
  })
})
