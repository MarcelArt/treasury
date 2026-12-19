import process from 'node:process'
import { Cron } from 'croner'
import { definePlugin } from 'nitro'
import { closeDb, getDatabaseUrl, runMigrations } from '../db/client'
import { DEFAULT_GOLD_PRICE_SOURCE_URL, fetchHargaEmasOrg } from '../gold/scraper'
import {
  DrizzleGoldPriceStore,
  scrapeAndStoreGoldPrices,
  seedGoldPricesIfEmpty,
} from '../gold/service'

const GOLD_PRICE_CRON_EXPRESSION = '0 9,12,17 * * *'
const GOLD_PRICE_TIMEZONE = 'Asia/Jakarta'

export default definePlugin((nitroApp) => {
  if (import.meta.prerender || !getDatabaseUrl() || process.env.GOLD_PRICE_CRON_DISABLED === '1') {
    return
  }

  let job: Cron | null = null
  let closed = false

  nitroApp.hooks.hook('close', async () => {
    closed = true
    job?.stop()
    job = null
    await closeDb()
  })

  const sourceUrl = process.env.GOLD_PRICE_SOURCE_URL?.trim() || DEFAULT_GOLD_PRICE_SOURCE_URL
  const store = new DrizzleGoldPriceStore()
  const scrapeDeps = {
    store,
    sourceUrl,
    fetchHtml: () => fetchHargaEmasOrg(sourceUrl),
  }

  void (async () => {
    try {
      console.info('[gold-prices] Running database migrations...')
      await runMigrations()
      if (closed) return

      try {
        const seeded = await seedGoldPricesIfEmpty(scrapeDeps)
        if (seeded) {
          console.info(
            `[gold-prices] Cold-start seeded snapshot #${seeded.id} (${seeded.retrievedAt})`,
          )
        } else {
          console.info('[gold-prices] Existing gold price snapshot found; skipping cold-start seed')
        }
      } catch (error) {
        console.error('[gold-prices] Cold-start seed failed:', error)
      }

      if (closed) return

      job = new Cron(
        GOLD_PRICE_CRON_EXPRESSION,
        { timezone: GOLD_PRICE_TIMEZONE, protect: true },
        async () => {
          try {
            const snapshot = await scrapeAndStoreGoldPrices(scrapeDeps)
            console.info(
              `[gold-prices] Scheduled scrape stored snapshot #${snapshot.id} (${snapshot.retrievedAt})`,
            )
          } catch (error) {
            console.error('[gold-prices] Scheduled scrape failed:', error)
          }
        },
      )

      console.info(
        `[gold-prices] Scheduled cronjob "${GOLD_PRICE_CRON_EXPRESSION}" (${GOLD_PRICE_TIMEZONE})`,
      )
    } catch (error) {
      console.error('[gold-prices] Startup initialization failed:', error)
    }
  })()
})
