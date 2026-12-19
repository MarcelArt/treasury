import { HTTPError, defineHandler } from 'nitro'
import { getDatabaseUrl } from '../../db/client'
import { downsampleHistory } from '../../gold/history'
import { DrizzleGoldPriceStore, type GoldPriceStore } from '../../gold/service'

type StoreInput = GoldPriceStore | null | (() => GoldPriceStore | null)

/**
 * `GET /api/gold-prices/history`: public gold price snapshots for the history
 * chart, oldest first. Recent snapshots come in full; older ones are thinned to
 * the last snapshot of each WIB day (`downsampleHistory`).
 */
export function createHistoryHandler(storeOrGetter: StoreInput, now: () => Date = () => new Date()) {
  return defineHandler(async (event) => {
    const store = typeof storeOrGetter === 'function' ? storeOrGetter() : storeOrGetter
    if (!store) {
      throw new HTTPError({ status: 503, message: 'Gold prices are not available yet' })
    }

    const snapshots = downsampleHistory(await store.listAll(), now())
    event.res.headers.set('cache-control', 'public, max-age=300')
    return { snapshots }
  })
}

const defaultStore = new DrizzleGoldPriceStore()

export default createHistoryHandler(() => (getDatabaseUrl() ? defaultStore : null))
