import { HTTPError, defineHandler } from 'nitro'
import { getDatabaseUrl } from '../../db/client'
import { DrizzleGoldPriceStore, type GoldPriceStore } from '../../gold/service'

type StoreInput = GoldPriceStore | null | (() => GoldPriceStore | null)

export function createLatestHandler(storeOrGetter: StoreInput) {
  return defineHandler(async (event) => {
    const store = typeof storeOrGetter === 'function' ? storeOrGetter() : storeOrGetter
    if (!store) {
      throw new HTTPError({ status: 503, message: 'Gold prices are not available yet' })
    }

    const latest = await store.getLatest()
    if (!latest) {
      throw new HTTPError({ status: 503, message: 'Gold prices are not available yet' })
    }

    event.res.headers.set('cache-control', 'public, max-age=300')
    return latest
  })
}

const defaultStore = new DrizzleGoldPriceStore()

export default createLatestHandler(() => (getDatabaseUrl() ? defaultStore : null))
