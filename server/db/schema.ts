import { index, jsonb, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core'
import type { GoldBrandPriceMaps } from '../gold/types'

export const goldPrices = pgTable(
  'gold_prices',
  {
    id: serial('id').primaryKey(),
    retrievedAt: timestamp('retrieved_at', { withTimezone: true, mode: 'string' }).notNull(),
    sources: text('sources').array().notNull(),
    buy: jsonb('buy').$type<GoldBrandPriceMaps>().notNull(),
    buyBack: jsonb('buy_back').$type<GoldBrandPriceMaps>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [index('gold_prices_retrieved_at_idx').on(table.retrievedAt.desc())],
)
