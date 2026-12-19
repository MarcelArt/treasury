import { asc, desc } from 'drizzle-orm'
import { getDb, type Database } from '../db/client'
import { goldPrices } from '../db/schema'
import { parseGoldPriceSnapshot } from './scraper'
import type { GoldPriceSnapshot } from './types'

export interface GoldPriceStore {
  getLatest(): Promise<GoldPriceSnapshot | null>
  /** Every stored snapshot, oldest first. */
  listAll(): Promise<GoldPriceSnapshot[]>
  insert(input: Omit<GoldPriceSnapshot, 'id'>): Promise<GoldPriceSnapshot>
}

function toIsoTimestamp(value: string): string {
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString()
}

export class DrizzleGoldPriceStore implements GoldPriceStore {
  private readonly resolveDb: () => Database

  constructor(db?: Database) {
    this.resolveDb = db ? () => db : getDb
  }

  async getLatest(): Promise<GoldPriceSnapshot | null> {
    const [row] = await this.resolveDb()
      .select({
        id: goldPrices.id,
        retrievedAt: goldPrices.retrievedAt,
        sources: goldPrices.sources,
        buy: goldPrices.buy,
        buyBack: goldPrices.buyBack,
      })
      .from(goldPrices)
      .orderBy(desc(goldPrices.retrievedAt), desc(goldPrices.id))
      .limit(1)

    return row ? { ...row, retrievedAt: toIsoTimestamp(row.retrievedAt) } : null
  }

  async listAll(): Promise<GoldPriceSnapshot[]> {
    const rows = await this.resolveDb()
      .select({
        id: goldPrices.id,
        retrievedAt: goldPrices.retrievedAt,
        sources: goldPrices.sources,
        buy: goldPrices.buy,
        buyBack: goldPrices.buyBack,
      })
      .from(goldPrices)
      .orderBy(asc(goldPrices.retrievedAt), asc(goldPrices.id))

    return rows.map((row) => ({ ...row, retrievedAt: toIsoTimestamp(row.retrievedAt) }))
  }

  async insert(input: Omit<GoldPriceSnapshot, 'id'>): Promise<GoldPriceSnapshot> {
    const [row] = await this.resolveDb()
      .insert(goldPrices)
      .values({
        retrievedAt: input.retrievedAt,
        sources: input.sources,
        buy: input.buy,
        buyBack: input.buyBack,
      })
      .returning({
        id: goldPrices.id,
        retrievedAt: goldPrices.retrievedAt,
        sources: goldPrices.sources,
        buy: goldPrices.buy,
        buyBack: goldPrices.buyBack,
      })

    if (!row) {
      throw new Error('Failed to insert gold price snapshot')
    }
    return { ...row, retrievedAt: toIsoTimestamp(row.retrievedAt) }
  }
}

export interface ScrapeAndStoreDeps {
  store: GoldPriceStore
  fetchHtml: () => Promise<string>
  sourceUrl: string
  now?: () => Date
  retries?: number
  backoffMs?: number
  sleep?: (ms: number) => Promise<void>
  logger?: Pick<Console, 'warn' | 'error' | 'info'>
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms)
  })

export async function scrapeAndStoreGoldPrices(
  deps: ScrapeAndStoreDeps,
): Promise<GoldPriceSnapshot> {
  const retries = Math.max(1, deps.retries ?? 3)
  const backoffMs = deps.backoffMs ?? 2_000
  const sleep = deps.sleep ?? defaultSleep
  const now = deps.now ?? (() => new Date())
  const logger = deps.logger ?? console

  let lastError: unknown

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const html = await deps.fetchHtml()
      const snapshot = parseGoldPriceSnapshot(html, deps.sourceUrl, now().toISOString())
      return await deps.store.insert(snapshot)
    } catch (error) {
      lastError = error
      logger.warn(`[gold-prices] Scrape attempt ${attempt}/${retries} failed:`, error)
      if (attempt < retries) {
        await sleep(backoffMs * 2 ** (attempt - 1))
      }
    }
  }

  throw lastError
}

export async function seedGoldPricesIfEmpty(
  deps: ScrapeAndStoreDeps,
): Promise<GoldPriceSnapshot | null> {
  const existing = await deps.store.getLatest()
  if (existing) return null
  return await scrapeAndStoreGoldPrices(deps)
}
