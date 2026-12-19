import type { GoldPriceClient } from '#/lib/gold/price-client'
import type { GoldPriceSnapshot } from '#/lib/gold/types'
import { makeGoldPriceSnapshot } from '#/test/factories'

/**
 * Stands in for `GET /api/gold-prices/latest` and `/history`. Set `nextResult`
 * to a snapshot or Error, and `nextHistory` to a list of snapshots or Error.
 */
export class FakeGoldPriceClient implements GoldPriceClient {
  nextResult: GoldPriceSnapshot | Error
  nextHistory: GoldPriceSnapshot[] | Error = []
  calls = 0
  historyCalls = 0

  constructor(initial: GoldPriceSnapshot | Error = makeGoldPriceSnapshot()) {
    this.nextResult = initial
  }

  async fetchLatest(): Promise<GoldPriceSnapshot> {
    this.calls += 1
    if (this.nextResult instanceof Error) throw this.nextResult
    return this.nextResult
  }

  async fetchHistory(): Promise<GoldPriceSnapshot[]> {
    this.historyCalls += 1
    if (this.nextHistory instanceof Error) throw this.nextHistory
    return this.nextHistory
  }
}
