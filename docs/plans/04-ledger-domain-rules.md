# 04 · Money and ledger rules (pure functions)

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** one tested module defines Treasury's data shapes and rules. It covers:

- the types and zod schemas for wallets, entries and the ledger document
- reading typed amounts into hundredths, and formatting hundredths for display
- balances, totals per currency, and monthly and tag summaries (with the transfer exclusions)
- tag normalization

It has no React and no storage, and every later step imports it.

**Prerequisites:** [02](02-tooling-and-client-only-rendering.md).

**Ends when:** `src/lib/money/` and `src/lib/ledger/` exist with full unit tests. No UI changes.

## Starting point

- `zod` ^4.3.6 is already a dependency.
- Vocabulary comes from [CONTEXT.md](../../CONTEXT.md): Wallet, Entry, Income, Expense, Transfer, Amount, Balance, Tag, Occurred at, Ledger.
- Decisions: [ADR-0003](../adr/0003-amounts-stored-as-hundredths.md) (hundredths for every currency) and [ADR-0004](../adr/0004-transfers-as-linked-entry-pairs.md) (transfer pairs and the totals exclusion).
- `Intl` formatting was checked on Node 24. **The output contains U+00A0 non-breaking spaces**, so tests normalize them with `s.replace(/ /g, ' ')`.

  | Input | Output |
  |---|---|
  | `id-ID`, IDR, 1000000 | `Rp 1.000.000` |
  | `id-ID`, IDR, 1000.5 | `Rp 1.000,50` |
  | `en-US`, IDR, 1000000 | `IDR 1,000,000` |
  | `en-US`, USD, 12 | `$12` |
  | `en-US`, USD, 12.5 | `$12.50` |
  | `id-ID`, USD, 12.5 | `US$12,50` |
  | `en-US`, IDR, −250000 | `-IDR 250,000` |

Files (all **new**):

| Path | Exports |
|---|---|
| `src/lib/ledger/types.ts` | `Wallet`, `Entry`, `EntryKind`, `LedgerSnapshot`, `LedgerDocument` |
| `src/lib/ledger/schema.ts` | `walletSchema`, `entrySchema`, `ledgerDocumentSchema`, `walletInputSchema`, `entryInputSchema`, `transferInputSchema` |
| `src/lib/ledger/ids.ts` | `newId()`, `nowIso()` |
| `src/lib/money/money.ts` | `parseAmount`, `formatAmount`, `formatAmountForInput`, `MAX_AMOUNT` |
| `src/lib/ledger/balance.ts` | `walletBalances`, `totalsByCurrency` |
| `src/lib/ledger/summary.ts` | `monthKey`, `monthlySummary`, `tagBreakdown`, `monthSeries` |
| `src/lib/ledger/tags.ts` | `normalizeTag`, `normalizeTags`, `collectTags` |
| `src/lib/ledger/document.ts` | `toLedgerDocument`, `EMPTY_SNAPSHOT` |

## Design

1. **Types.** Every record carries sync fields; local-only fields such as `dirty` are added in step 05. Times are ISO-8601 UTC strings from `toISOString()`.

```ts
// src/lib/ledger/types.ts (new)
export type EntryKind = 'income' | 'expense'

export interface Wallet {
  id: string
  name: string
  currency: string            // ISO 4217, uppercase, e.g. "IDR"
  archived: boolean
  deleted: boolean            // tombstone (only for wallets that never had entries)
  createdAt: string
  updatedAt: string
}

export interface Entry {
  id: string
  walletId: string
  kind: EntryKind
  amount: number              // positive integer, value × 100 (ADR-0003)
  description: string         // 1–200 chars, trimmed
  tags: string[]              // normalized, unique
  occurredAt: string          // when the money moved
  transferId: string | null   // shared by both halves of a transfer (ADR-0004)
  deleted: boolean            // tombstone
  createdAt: string
  updatedAt: string
}

export interface LedgerSnapshot { wallets: Wallet[]; entries: Entry[] }

export interface LedgerDocument extends LedgerSnapshot {
  format: 'treasury-ledger'
  schemaVersion: 1
  savedAt: string
}
```

2. **Schemas.** These are used by forms (steps 07–09), Drive downloads (step 13) and backup imports (step 14).
   - `entrySchema.amount` is `z.number().int().positive().max(MAX_AMOUNT)`.
   - `description` is `z.string().trim().min(1).max(200)`.
   - `currency` is `z.string().regex(/^[A-Z]{3}$/)`.
   - `ledgerDocumentSchema` is `z.object({ format: z.literal('treasury-ledger'), schemaVersion: z.literal(1), savedAt, wallets: z.array(walletSchema), entries: z.array(entrySchema) })`.
   - The input schemas omit the system fields (`id`, `createdAt`, `updatedAt`, `deleted`).
   - `transferInputSchema` refines that `fromWalletId !== toWalletId`. The same-currency rule needs wallet data, so the repository (step 05) checks it.

3. **Money.** All arithmetic is integer or string; floating point is never used to store a value.

```ts
// src/lib/money/money.ts (new)
export const MAX_AMOUNT = 99_999_999_999_999 // hundredths (just under 1 trillion units)

/** "1.250.000,5" (id-ID) or "1,250,000.5" (en-US) → 125000050. Returns null for empty, zero, negative,
 *  >2 decimals, non-numeric or > MAX_AMOUNT. Group separators optional. */
export function parseAmount(input: string, intlLocale: string): number | null

/** 125000050, "IDR", "id-ID" → "Rp 1.250.000,50"; 100000000 → "Rp 1.000.000" (fraction hidden when zero). */
export function formatAmount(hundredths: number, currency: string, intlLocale: string): string {
  const hasCents = hundredths % 100 !== 0
  return new Intl.NumberFormat(intlLocale, {
    style: 'currency', currency,
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  }).format(hundredths / 100)
}

/** Value for pre-filling an edit field without the currency symbol: 125000050 → "1250000,50" (id) / "1250000.50" (en). */
export function formatAmountForInput(hundredths: number, intlLocale: string): string
```

   `parseAmount` finds the locale's group and decimal characters with `new Intl.NumberFormat(locale).formatToParts(12345.6)`. It removes group characters and splits on the decimal character. Both parts must be digits only, and the fraction may have at most 2 digits (padded right). The result is `BigInt(int) * 100n + BigInt(frac)`, checked against `MAX_AMOUNT` before converting to `Number`. As a convenience for numeric keypads, a lone `.` in `id-ID` input with exactly 1–2 digits after it is read as a decimal point, e.g. `"12.5"` → 1250. Any other `.` is a group separator: `"1.000"` → 100000.

4. **Balances and totals.** Deleted entries never count.

```ts
// src/lib/ledger/balance.ts (new)
/** walletId → incomes − expenses (hundredths, may be negative). Ignores deleted entries. */
export function walletBalances(entries: Entry[]): Map<string, number>

/** One total per currency over active (not archived, not deleted) wallets, sorted by currency code. */
export function totalsByCurrency(wallets: Wallet[], balances: Map<string, number>): Array<{ currency: string; total: number }>
```

5. **Summaries.** Months are calendar months in the device's time zone (`monthKey(iso, timeZone?)` returns `"YYYY-MM"`).

```ts
// src/lib/ledger/summary.ts (new)
export interface SummaryScope { month: string; walletId?: string; timeZone?: string }

/** Per currency: income, expense, net for the month.
 *  walletId set → that wallet only, transfer entries INCLUDED.
 *  walletId unset → all wallets, entries with transferId EXCLUDED (ADR-0004). */
export function monthlySummary(entries: Entry[], wallets: Wallet[], scope: SummaryScope):
  Array<{ currency: string; income: number; expense: number; net: number }>

/** Expense totals per (currency, tag) for the month; transfer entries always excluded;
 *  an entry with two tags counts toward both; untagged entries go under tag "" (shown as "Untagged"). */
export function tagBreakdown(entries: Entry[], wallets: Wallet[], scope: SummaryScope):
  Array<{ currency: string; tag: string; total: number }>

/** Last `count` month keys ending at `endMonth`, oldest first: monthSeries('2026-02', 3) → ['2025-12','2026-01','2026-02'] */
export function monthSeries(endMonth: string, count: number): string[]
```

6. **Tags.** `normalizeTag` trims, lowercases, collapses inner whitespace to one space and strips a leading `#`. It returns `null` if the result is empty or over 32 characters. `normalizeTags` normalizes, drops nulls and removes duplicates, keeping first-seen order. `collectTags(entries)` counts the tags on non-deleted entries and returns `{ tag, count }[]`, sorted by count (highest first) and then by tag.

7. **Document.** `toLedgerDocument(snapshot, savedAt)` returns the `LedgerDocument` with wallets and entries sorted by `id`, so the same data always produces the same JSON. `EMPTY_SNAPSHOT = { wallets: [], entries: [] }`.

## Tests

All files are **new**. Factories go in `src/test/factories.ts` (**new**): `makeWallet(overrides)` and `makeEntry(overrides)`, with fixed default times so results are deterministic.

| File | Cases (setup → action → expected) |
|---|---|
| `src/lib/money/money.test.ts` | **parseAmount** (id-ID): `"1.250.000"` → 125000000; `"1.250.000,50"` → 125000050; `"12.5"` → 1250; `"0"` → null; `"-5"` → null; `"1,23"` → 123 (comma is the decimal separator in id-ID); `"1,999"` → null (three decimals); `"1.000"` → 100000 (a dot followed by three digits is a group separator); `"abc"` → null; `""` → null; `"1000000000000"` → null (above `MAX_AMOUNT`). **parseAmount** (en-US): `"1,250,000.5"` → 125000050; `"12.345"` → null. **formatAmount**: every row of the `Intl` table above, using `hundredths = value × 100`. **formatAmountForInput**: 125000050 in id-ID → `"1250000,50"`; 100000 in en-US → `"1000"`. |
| `src/lib/ledger/balance.test.ts` | Wallet A has income 1000 and expense 300, plus a deleted income 999 → A is 700. Wallet B with only an expense is negative. `totalsByCurrency` with two IDR wallets, one USD wallet and one archived IDR wallet → two rows (IDR = sum of the two active wallets, USD), sorted. |
| `src/lib/ledger/summary.test.ts` | One month with a transfer pair (expense in A, income in B, same `transferId`), a normal expense in A and a normal income in B. All wallets → the transfer pair is excluded from income and expense. Wallet A only → the transfer expense is included. Entries at `2026-01-31T17:30:00Z` with `timeZone: 'Asia/Jakarta'` fall in `2026-02`. `tagBreakdown`: an expense tagged `['food','family']` adds to both tags, an untagged expense goes under `""`, and transfer entries are excluded. `monthSeries('2026-02', 3)` returns the three keys. |
| `src/lib/ledger/tags.test.ts` | `normalizeTag('  #Food  Court ')` → `'food court'`; `'   '` → null; 33 characters → null; `normalizeTags(['A','a','b'])` → `['a','b']`; `collectTags` ignores deleted entries and sorts by count. |
| `src/lib/ledger/schema.test.ts` | `entrySchema` rejects amount `0`, `1.5` and a description of 201 characters, and trims `"  x "` to `"x"`. `walletInputSchema` rejects currency `"idr"`. `transferInputSchema` rejects identical from and to wallets. `ledgerDocumentSchema` rejects `schemaVersion: 2`. |
| `src/lib/ledger/document.test.ts` | The same snapshot in two different orders → identical `JSON.stringify(toLedgerDocument(...))`. |

```bash
npm test
```

## Done when

1. `parseAmount` and `formatAmount` implement ADR-0003: values stored × 100, decimals hidden when zero, locale-aware separators. Every table case passes.
2. Balances are incomes minus expenses with no opening balance, and negative values are allowed.
3. All-wallet summaries exclude transfer entries; single-wallet summaries include them; the tag breakdown excludes them.
4. Tags are normalized lowercase, unique, and at most 32 characters.
5. `npm test` and `npm run typecheck` pass.
