import { Buffer } from 'node:buffer'
import { timingSafeEqual } from 'node:crypto'
import process from 'node:process'
import { HTTPError, defineHandler } from 'nitro'
import { getDatabaseUrl } from '../../db/client'
import { DEFAULT_GOLD_PRICE_SOURCE_URL, fetchHargaEmasOrg } from '../../gold/scraper'
import {
  DrizzleGoldPriceStore,
  scrapeAndStoreGoldPrices,
  type GoldPriceStore,
} from '../../gold/service'

export interface RefreshHandlerDeps {
  secret?: string | (() => string | undefined)
  store: GoldPriceStore | null | (() => GoldPriceStore | null)
  fetchHtml?: () => Promise<string>
  sourceUrl?: string | (() => string)
  now?: () => Date
  retries?: number
  backoffMs?: number
  sleep?: (ms: number) => Promise<void>
}

function safeTokenEquals(actual: string, expected: string): boolean {
  const actualBuf = Buffer.from(actual, 'utf8')
  const expectedBuf = Buffer.from(expected, 'utf8')
  if (actualBuf.length !== expectedBuf.length) {
    return false
  }
  return timingSafeEqual(actualBuf, expectedBuf)
}

export function createRefreshHandler(deps: RefreshHandlerDeps) {
  return defineHandler(async (event) => {
    const secret = (typeof deps.secret === 'function' ? deps.secret() : deps.secret)?.trim()
    if (!secret) {
      throw new HTTPError({ status: 404, message: 'Not Found' })
    }

    const authHeader = event.req.headers.get('authorization') ?? ''
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim())
    const providedToken = match?.[1]?.trim() ?? ''
    if (!providedToken || !safeTokenEquals(providedToken, secret)) {
      throw new HTTPError({ status: 401, message: 'Unauthorized' })
    }

    const store = typeof deps.store === 'function' ? deps.store() : deps.store
    if (!store) {
      throw new HTTPError({ status: 503, message: 'Database is not configured' })
    }

    const sourceUrl =
      (typeof deps.sourceUrl === 'function' ? deps.sourceUrl() : deps.sourceUrl) ??
      DEFAULT_GOLD_PRICE_SOURCE_URL
    const fetchHtml = deps.fetchHtml ?? (() => fetchHargaEmasOrg(sourceUrl))

    try {
      return await scrapeAndStoreGoldPrices({
        store,
        fetchHtml,
        sourceUrl,
        now: deps.now,
        retries: deps.retries,
        backoffMs: deps.backoffMs,
        sleep: deps.sleep,
      })
    } catch (error) {
      console.error('[gold-prices] Manual refresh failed:', error)
      throw new HTTPError({ status: 502, message: 'Failed to refresh gold prices' })
    }
  })
}

const defaultStore = new DrizzleGoldPriceStore()

export default createRefreshHandler({
  secret: () => process.env.GOLD_REFRESH_SECRET,
  store: () => (getDatabaseUrl() ? defaultStore : null),
  sourceUrl: () => process.env.GOLD_PRICE_SOURCE_URL?.trim() || DEFAULT_GOLD_PRICE_SOURCE_URL,
})
