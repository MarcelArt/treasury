# 24 · Gold domain rules, valuation engine, v2 ledger schemas and EN/ID i18n

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** Pure, tested TypeScript domain types, Zod schemas, valuation and P/L calculations, `schemaVersion: 2` ledger document support (with backwards-compatible reading of `schemaVersion: 1`), and complete English and Bahasa Indonesia copy exist for **gold holdings**, **gold price snapshots**, and **privacy mode**.

**Prerequisites:** [03](03-app-shell-i18n-theme.md) (EN/ID i18n messages), [04](04-ledger-domain-rules.md) (ledger types, schemas, money hundredths), [19](19-accounting-ledger-engine.md) (latest EN/ID message surface).

**Ends when:** Pure gold valuation, spread, backdate validation, v1→v2 document compatibility, and i18n parity tests pass via `npm test` and `npm run typecheck`.

## Starting point

- `src/lib/ledger/types.ts` defines `Wallet`, `Entry`, `LedgerSnapshot` (`{ wallets, entries }`), and `LedgerDocument` (`schemaVersion: 1`).
- `src/lib/ledger/document.ts` defines `EMPTY_SNAPSHOT`, `canonicalWallet`, `canonicalEntry`, and `toLedgerDocument`.
- `src/lib/ledger/schema.ts` validates `walletSchema`, `entrySchema`, and `ledgerDocumentSchema` (currently `schemaVersion: z.literal(1)`).
- `src/lib/money/money.ts` exports `MAX_AMOUNT`, `formatAmount`, `parseAmount`, and `formatAmountForInput` (all amounts stored as positive integers equal to value × 100 per ADR-0003).
- `src/lib/i18n/messages.en.ts` and `messages.id.ts` hold all UI copy, enforced for structural parity by `Messages` typing and `src/lib/i18n/messages.test.ts`.

Files to create or modify:

| Path | Change |
|---|---|
| `src/lib/gold/types.ts` | **new**: `GoldBrand` (`'antam' \| 'ubs'`), `GOLD_BRANDS`, `STANDARD_GOLD_WEIGHTS`, `GoldHolding`, `GoldPriceSnapshot`, `GoldHoldingValuation`, `GoldPortfolioSummary`, `GoldPriceTableRow` |
| `src/lib/gold/schema.ts`, `src/lib/gold/schema.test.ts` | **new**: `goldBrandSchema`, `goldHoldingSchema`, `goldHoldingInputSchema`, `goldPriceSnapshotSchema`, `isPurchasedAtInFuture(iso, nowMs)` |
| `src/lib/gold/valuation.ts`, `src/lib/gold/valuation.test.ts` | **new**: `formatWeightKey`, `resolveBuybackPriceHundredths`, `evaluateHolding`, `summarizeGoldPortfolio`, `buildBrandPriceTable` |
| `src/lib/ledger/types.ts` | **modify**: add `goldHoldings: GoldHolding[]` to `LedgerSnapshot`; bump `LedgerDocument['schemaVersion']` to `2` |
| `src/lib/ledger/document.ts`, `src/lib/ledger/document.test.ts` | **modify**: add `canonicalGoldHolding`, include `goldHoldings: []` in `EMPTY_SNAPSHOT`, emit `schemaVersion: 2` and sorted `goldHoldings` in `toLedgerDocument` |
| `src/lib/ledger/schema.ts`, `src/lib/ledger/schema.test.ts` | **modify**: update `ledgerDocumentSchema` to accept both `schemaVersion: 1` (normalizing `goldHoldings` to `[]`) and `schemaVersion: 2` (with `goldHoldings: z.array(goldHoldingSchema)`) |
| `src/lib/i18n/messages.en.ts`, `src/lib/i18n/messages.id.ts` | **modify**: add `nav.gold`, `privacy.*`, `gold.*`, and `backup.*` gold-holding count keys |

## Design

1. **Gold holding and snapshot types (`src/lib/gold/types.ts`).** Store `buyPrice` in hundredths (`value × 100`, ADR-0003) so holdings share `AmountText`, `DecimalAmountInput`, and linked wallet `Entry.amount` with zero unit conversion:

```ts
// src/lib/gold/types.ts (new)
export const GOLD_BRANDS = ['antam', 'ubs'] as const
export type GoldBrand = (typeof GOLD_BRANDS)[number]

/** Common gram denominations offered as quick-picks in the Add/Edit form. */
export const STANDARD_GOLD_WEIGHTS = [0.1, 0.25, 0.5, 1, 2, 3, 5, 10, 25, 50, 100] as const

export interface GoldHolding {
  id: string
  brand: GoldBrand
  /** Positive gram weight (e.g. 0.5, 1, 5, 10), up to 4 decimal places. */
  weightGrams: number
  /** Total IDR paid, stored as positive integer × 100 (ADR-0003). */
  buyPrice: number
  /** ISO-8601 UTC timestamp; defaults to now on creation, backdatable, never in the future. */
  purchasedAt: string
  /** Optional trimmed note (0–200 chars), e.g. store or certificate reference. */
  note: string
  /** Linked IDR wallet expense entry id when recorded from a wallet; null when standalone. */
  linkedEntryId: string | null
  /** Tombstone (ADR-0002). */
  deleted: boolean
  createdAt: string
  updatedAt: string
}

export interface GoldPriceSnapshot {
  id: number
  retrievedAt: string
  sources: string[]
  buy: Record<GoldBrand, Record<string, number>>
  buyBack: Record<GoldBrand, Record<string, number>>
}
```

2. **Validation and backdate rule (`src/lib/gold/schema.ts`).**
   - `weightGrams`: `z.number().finite().positive().max(100_000)` rounded/validated to at most 4 decimal places (`Math.round(w * 10_000) / 10_000 === w`).
   - `buyPrice`: `z.number().int().positive().max(MAX_AMOUNT)` (hundredths).
   - `note`: `z.string().trim().max(200)` (defaults to `''` on input).
   - `linkedEntryId`: `z.string().min(1).nullable()`.
   - `goldHoldingInputSchema`: omits `id`, `linkedEntryId`, `deleted`, `createdAt`, `updatedAt`, makes `purchasedAt` optional (defaults to `clock()` in `LedgerRepo`), and accepts optional `walletId?: string | null` for the optional IDR wallet link.
   - `isPurchasedAtInFuture(iso: string, nowMs: number)`: returns `Date.parse(iso) > nowMs + 60_000` (a 60-second tolerance covers `datetime-local` minute rounding when the user submits "now" without changing the picker).

3. **Valuation & P/L math (`src/lib/gold/valuation.ts`).**
   - `formatWeightKey(weightGrams: number)`: converts `5.0 → "5"`, `0.5 → "0.5"`, `0.25 → "0.25"`, stripping trailing zeros cleanly (`Number(weightGrams.toFixed(4)).toString()`).
   - `resolveBuybackPriceHundredths(brand, weightGrams, snapshot)`:

```ts
// src/lib/gold/valuation.ts (new)
export interface ResolvedBuyback {
  /** Current buyback value in hundredths (IDR × 100). */
  value: number
  /** 'exact' when weight matched a scraped denomination; 'extrapolated' when computed from 1g. */
  method: 'exact' | 'extrapolated'
}

export function resolveBuybackPriceHundredths(
  brand: GoldBrand,
  weightGrams: number,
  snapshot: GoldPriceSnapshot | null,
): ResolvedBuyback | null {
  if (!snapshot) return null
  const table = snapshot.buyBack[brand]
  const exact = table[formatWeightKey(weightGrams)]
  if (typeof exact === 'number' && exact > 0) {
    return { value: Math.round(exact * 100), method: 'exact' }
  }
  const perGram = table['1']
  if (typeof perGram === 'number' && perGram > 0) {
    return { value: Math.round(weightGrams * perGram) * 100, method: 'extrapolated' }
  }
  return null
}
```

   - `evaluateHolding(holding, snapshot)` returns `{ holding, currentValue: number | null, method: 'exact' | 'extrapolated' | null, profit: number | null, profitPercent: number | null }`, where `profit = currentValue - holding.buyPrice` and `profitPercent = holding.buyPrice > 0 ? (profit / holding.buyPrice) * 100 : 0`.
   - `summarizeGoldPortfolio(holdings, snapshot)` ignores deleted holdings and computes:
     - `itemCount`
     - `totalWeightGrams` (rounded to 4 decimals to eliminate IEEE-754 drift like `0.1 + 0.2 = 0.30000000000000004`)
     - `totalInvested` (sum of `buyPrice`, hundredths)
     - `currentValue` (sum of evaluated `currentValue`, or `null` if `snapshot === null` and `itemCount > 0`; `0` when empty)
     - `profit` and `profitPercent` (`null` when `currentValue === null`; `0` when empty)
   - `buildBrandPriceTable(brand, snapshot)` returns `GoldPriceTableRow[]` sorted by numeric gram weight ascending, each with `{ weightKey, weightGrams, buyPriceHundredths, buybackPriceHundredths, spreadPercent }` where `spreadPercent = buy > 0 ? Math.abs(((buyback - buy) / buy) * 100) : 0`.

4. **`LedgerDocument` v2 with v1 backwards compatibility (`src/lib/ledger/schema.ts`, `document.ts`).**

```ts
// src/lib/ledger/schema.ts (modify)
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
```

   Note: `src/lib/backup/json-backup.ts` (updated in step 25) will check `schemaVersion !== 1 && schemaVersion !== 2` before calling `ledgerDocumentSchema.safeParse(json)`. Update existing `LedgerSnapshot` fixtures in tests that build raw snapshots to include `goldHoldings: []` (or default it via `EMPTY_SNAPSHOT`).

5. **EN/ID i18n (`src/lib/i18n/messages.en.ts` and `messages.id.ts`).** Add:
   - `nav.gold` (`'Gold'` / `'Emas'`)
   - `privacy`: `hideAmounts`, `showAmounts`, `maskedLabel` (`'Amount hidden'` / `'Nominal disembunyikan'`)
   - `gold`: screen titles, brand labels (`Antam`, `UBS`), summary KPIs (`Current value`, `Invested`, `Profit`, `Loss`, `Total weight`, `Holdings`), `Today's prices`, `per gram`, `Buy`, `Buyback`, `Spread`, `Price list`, `Updated …`, `Offline — last updated …`, `Prices unavailable`, `Estimated from 1g buyback`, Add/Edit/Delete holding copy, optional wallet-link label & description (`Also record as wallet expense`, `Standalone (no wallet)`, `Only active IDR wallets`, `Linked to <wallet>`), validation errors (`Purchased time can't be in the future`, `Enter a weight greater than 0`), and `goldPurchaseDescription(brand, weight, note)` (`'Gold purchase: Antam 5g'` / `'Pembelian emas: Antam 5g'`).

## Tests

Run `npm test` and `npm run typecheck`.

| File | Interface under test | Setup → action → expected |
|---|---|---|
| `src/lib/gold/schema.test.ts` | `goldHoldingSchema`, `goldHoldingInputSchema`, `isPurchasedAtInFuture` | Valid Antam/UBS holdings pass; `brand: 'other'`, `weightGrams: 0`, `weightGrams: 0.12345`, `buyPrice: -100`, `note` > 200 chars fail. `isPurchasedAtInFuture` returns `false` for past and within +60s, `true` for +2m in future. |
| `src/lib/gold/valuation.test.ts` | `resolveBuybackPriceHundredths`, `evaluateHolding`, `summarizeGoldPortfolio`, `buildBrandPriceTable` | Exact denomination (`5`g UBS) returns exact scraped buyback × 100 with `method: 'exact'`. Non-standard weight (`1.5`g Antam) returns `Math.round(1.5 * perGram) * 100` with `method: 'extrapolated'`. Null snapshot returns `null` without throwing. Portfolio with `0.1g + 0.2g` gives `totalWeightGrams: 0.3` (no float drift) and exact profit/loss Rp & %. `buildBrandPriceTable` sorts weights numerically (`0.1, 0.25, 0.5, 1, 2, 10`) and computes spread %. |
| `src/lib/ledger/schema.test.ts` | `ledgerDocumentSchema` | `schemaVersion: 1` document (no `goldHoldings` field) parses cleanly to `schemaVersion: 2` with `goldHoldings: []`. `schemaVersion: 2` document preserves `goldHoldings`. `schemaVersion: 3` fails. |
| `src/lib/ledger/document.test.ts` | `toLedgerDocument`, `canonicalGoldHolding` | Emits `schemaVersion: 2`, strips local `dirty` field, sorts `goldHoldings` deterministically by `id`. |
| `src/lib/i18n/messages.test.ts` | `en`, `id` | Existing parity suite confirms every new `gold`, `privacy`, and `nav.gold` key exists in both `en` and `id`. |

## Done when

- **DW1:** `GoldHolding` stores `buyPrice` in hundredths (ADR-0003), allows only `'antam' | 'ubs'`, enforces positive gram weights (up to 4 decimals), optional note, and `purchasedAt` not in the future.
- **DW2:** `resolveBuybackPriceHundredths` uses exact scraped denomination buyback first and falls back to `weightGrams × 1g buyback` for custom weights; `summarizeGoldPortfolio` and `buildBrandPriceTable` pass all unit and boundary tests.
- **DW3:** `ledgerDocumentSchema` and `toLedgerDocument` upgrade `schemaVersion: 1` documents seamlessly to `schemaVersion: 2` with `goldHoldings`.
- **DW4:** All new EN and ID copy compiles under `Messages` and passes `src/lib/i18n/messages.test.ts`, `npm test`, and `npm run typecheck`.
