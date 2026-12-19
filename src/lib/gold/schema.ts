import { z } from 'zod'
import { MAX_AMOUNT } from '#/lib/money/money'
import { GOLD_BRANDS } from './types'
import type { GoldHolding, GoldPriceSnapshot } from './types'

const id = z.string().min(1)
/** ISO-8601 UTC with a `Z` suffix, as `toISOString()` writes it. */
const timestamp = z.iso.datetime()

const MAX_WEIGHT_GRAMS = 100_000
/** 60-second tolerance covers `datetime-local` minute rounding when submitting "now". */
export const FUTURE_PURCHASE_TOLERANCE_MS = 60_000

export const goldBrandSchema = z.enum(GOLD_BRANDS)

const weightGrams = z
  .number()
  .finite()
  .positive()
  .max(MAX_WEIGHT_GRAMS)
  .refine((w) => Math.round(w * 10_000) / 10_000 === w, 'Weight can have at most 4 decimal places')

const buyPrice = z.number().int().positive().max(MAX_AMOUNT)
const note = z.string().trim().max(200)

export const goldHoldingSchema = z.object({
  id,
  brand: goldBrandSchema,
  weightGrams,
  buyPrice,
  purchasedAt: timestamp,
  note,
  linkedEntryId: id.nullable(),
  deleted: z.boolean(),
  createdAt: timestamp,
  updatedAt: timestamp,
}) satisfies z.ZodType<GoldHolding>

/**
 * Form / repository input for adding a gold holding. `purchasedAt` is optional
 * and defaults to the repository clock; `walletId` links the purchase to an
 * active IDR wallet as an expense when provided.
 */
export const goldHoldingInputSchema = goldHoldingSchema
  .omit({ id: true, linkedEntryId: true, deleted: true, createdAt: true, updatedAt: true })
  .extend({
    purchasedAt: timestamp.optional(),
    note: note.default(''),
    walletId: id.nullable().optional(),
  })

export type GoldHoldingInput = z.input<typeof goldHoldingInputSchema>

const priceTableSchema = z.record(z.string().min(1), z.number().finite().nonnegative())

const brandPriceMapsSchema = z.object({
  antam: priceTableSchema,
  ubs: priceTableSchema,
})

export const goldPriceSnapshotSchema = z.object({
  id: z.number().int().nonnegative(),
  retrievedAt: timestamp,
  sources: z.array(z.string().min(1)),
  buy: brandPriceMapsSchema,
  buyBack: brandPriceMapsSchema,
}) satisfies z.ZodType<GoldPriceSnapshot>

/** `GET /api/gold-prices/history` and the device cache of it. */
export const goldPriceHistorySchema = z.object({
  snapshots: z.array(goldPriceSnapshotSchema),
})

/**
 * Returns `true` when `iso` is more than 60 seconds ahead of `nowMs`.
 * The 60-second tolerance accommodates `datetime-local` minute rounding.
 */
export function isPurchasedAtInFuture(iso: string, nowMs: number): boolean {
  const parsed = Date.parse(iso)
  if (Number.isNaN(parsed)) return false
  return parsed > nowMs + FUTURE_PURCHASE_TOLERANCE_MS
}
