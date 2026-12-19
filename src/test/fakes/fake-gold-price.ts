import type { GoldPriceClient } from '#/lib/gold/price-client'
import type { GoldPriceSnapshot } from '#/lib/gold/types'
import { makeGoldPriceSnapshot } from '#/test/factories'

/** Stands in for `GET /api/gold-prices/latest`. Set `nextResult` to a snapshot or Error. */
export class FakeGoldPriceClient implements GoldPriceClient {
  nextResult: GoldPriceSnapshot | Error
  calls = 0

  constructor(initial: GoldPriceSnapshot | Error = makeGoldPriceSnapshot()) {
    this.nextResult = initial
  }

  async fetchLatest(): Promise<GoldPriceSnapshot> {
    this.calls += 1
    if (this.nextResult instanceof Error) throw this.nextResult
    return this.nextResult
  }
}
