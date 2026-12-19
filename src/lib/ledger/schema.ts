import { z } from 'zod'
import { goldHoldingSchema } from '#/lib/gold/schema'
import { MAX_AMOUNT } from '#/lib/money/money'
import { normalizeTag } from './tags'
import type { Entry, LedgerDocument, Wallet } from './types'

/**
 * Validation for every record that enters the ledger: form input (steps
 * 07–09), Drive downloads (step 13) and backup imports (step 14).
 */

const id = z.string().min(1)
/** ISO-8601 UTC with a `Z` suffix, as `toISOString()` writes it. */
const timestamp = z.iso.datetime()
const currency = z.string().regex(/^[A-Z]{3}$/, 'Currency must be a three-letter uppercase ISO 4217 code')
const amount = z.number().int().positive().max(MAX_AMOUNT)
const description = z.string().trim().min(1).max(200)

/** A stored tag must already be in normalized form. */
const storedTag = z.string().refine((tag) => normalizeTag(tag) === tag, 'Tag is not normalized')

export const walletSchema = z.object({
  id,
  name: z.string().trim().min(1).max(60),
  currency,
  archived: z.boolean(),
  deleted: z.boolean(),
  createdAt: timestamp,
  updatedAt: timestamp,
}) satisfies z.ZodType<Wallet>

export const entrySchema = z.object({
  id,
  walletId: id,
  kind: z.enum(['income', 'expense']),
  amount,
  description,
  tags: z.array(storedTag).refine((tags) => new Set(tags).size === tags.length, 'Tags must be unique'),
  occurredAt: timestamp,
  transferId: id.nullable(),
  deleted: z.boolean(),
  createdAt: timestamp,
  updatedAt: timestamp,
}) satisfies z.ZodType<Entry>

const ledgerDocumentV1Schema = z.object({
  format: z.literal('treasury-ledger'),
  schemaVersion: z.literal(1),
  savedAt: timestamp,
  wallets: z.array(walletSchema),
  entries: z.array(entrySchema),
})

const ledgerDocumentV2Schema = ledgerDocumentV1Schema.extend({
  schemaVersion: z.literal(2),
  goldHoldings: z.array(goldHoldingSchema),
})

export const ledgerDocumentSchema: z.ZodType<LedgerDocument> = z
  .discriminatedUnion('schemaVersion', [ledgerDocumentV1Schema, ledgerDocumentV2Schema])
  .transform((doc) => ({
    format: doc.format,
    schemaVersion: 2 as const,
    savedAt: doc.savedAt,
    wallets: doc.wallets,
    entries: doc.entries,
    goldHoldings: doc.schemaVersion === 2 ? doc.goldHoldings : [],
  }))

/**
 * What the wallet form submits. `archived` is a separate toggle, not form
 * input, and is left out on purpose: a default here would silently unarchive
 * a wallet whenever a partial patch is parsed.
 */
export const walletInputSchema = walletSchema.pick({ name: true, currency: true })

/**
 * An income or expense as typed. Tags arrive raw and are normalized by the
 * repository; `occurredAt` defaults to now there. `transferId` is set only by
 * the transfer writes.
 */
export const entryInputSchema = entrySchema
  .omit({ id: true, transferId: true, deleted: true, createdAt: true, updatedAt: true })
  .extend({ tags: z.array(z.string()), occurredAt: timestamp.optional() })

/**
 * Both halves of a transfer (ADR-0004). The same-currency rule needs wallet
 * data, so the repository checks it.
 */
export const transferInputSchema = entryInputSchema
  .omit({ walletId: true, kind: true })
  .extend({ fromWalletId: id, toWalletId: id })
  .refine((t) => t.fromWalletId !== t.toWalletId, {
    error: 'A transfer needs two different wallets',
    path: ['toWalletId'],
  })

export type WalletInput = z.input<typeof walletInputSchema>
export type EntryInput = z.input<typeof entryInputSchema>
export type TransferInput = z.input<typeof transferInputSchema>
