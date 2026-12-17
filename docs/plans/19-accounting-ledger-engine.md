# 19 · Pure accounting-book wallet ledger engine and i18n

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** A pure, tested domain module (`src/lib/ledger/accounting.ts`) computes a single wallet's accounting-book ledger: deterministic chronological running balance starting from zero, Debit (income / incoming transfer) and Credit (expense / outgoing transfer) columns per [CONTEXT.md](../../CONTEXT.md), **Brought-forward balance** when a `from` date filter hides earlier entries, dashed (`null`) per-row running balances whenever subset filters (`type`, `tags`, `q`) hide intermediate entries, period totals (`totalDebit`, `totalCredit`, `net`, `closingBalance`), newest-first / oldest-first sorting, and URL search-param validation. English and Indonesian dictionaries gain all accounting and wallet-scoped overlay strings.

**Prerequisites:** [04](04-ledger-domain-rules.md) (`Entry`, `compareStrings`), [10](10-history-and-filters.md) (`dayKeyInZone`, `foldSearchText`). Can run in parallel with [17](17-shadcn-foundation-and-tokens.md) and [18](18-three-tier-app-shell.md).

**Ends when:** `computeWalletLedger` and `walletLedgerSearchSchema` pass unit tests covering chronological tie-breaking, negative balances, transfers, date-range Brought-forward rows, subset-filter balance hiding, and timezone day boundaries, and `messages.test.ts` passes for both English and Indonesian.

## Starting point

- `src/lib/ledger/types.ts` defines `Entry` (`id`, `walletId`, `kind: 'income' | 'expense'`, `amount` in hundredths, `description`, `tags`, `occurredAt`, `transferId`, `deleted`, `createdAt`, `updatedAt`).
- `src/lib/ledger/balance.ts` computes final `walletBalances(entries)` (order-independent sum), with no per-entry running balance or date-window partitioning.
- `src/features/history/history-filters.ts` exports `dayKeyInZone(iso, timeZone?)`, `foldSearchText(text)`, `dateRangePresets(today)`, and `matchingDatePreset(from, to, presets)`. Moving or re-exporting `dayKeyInZone` and `foldSearchText` from `src/lib/ledger/` keeps `src/lib/ledger/accounting.ts` free of `src/features/` imports (respecting the `00-README.md` layering rule that `src/lib/**` never imports from `src/features/**`).
- [CONTEXT.md](../../CONTEXT.md) defines **Debit** (an increase to a wallet's balance: income or incoming transfer half), **Credit** (a decrease to a wallet's balance: expense or outgoing transfer half), **Balance**, and **Brought-forward balance** (a wallet's balance immediately before the start of a filtered date range).

Files to create or modify:

| Path | Change |
|---|---|
| `src/lib/ledger/text-time.ts` | **new**: pure `dayKeyInZone` and `foldSearchText` extracted from `src/features/history/history-filters.ts` (which re-exports them so existing callers/tests stay untouched) |
| `src/features/history/history-filters.ts` | **modify**: import and re-export `dayKeyInZone` and `foldSearchText` from `#/lib/ledger/text-time` |
| `src/lib/ledger/accounting.ts` | **new**: `walletLedgerSearchSchema`, `WalletLedgerSearch`, `WalletLedgerFilters`, `WalletLedgerRow`, `WalletLedgerResult`, `cleanWalletLedgerSearch()`, `computeWalletLedger()` |
| `src/lib/ledger/accounting.test.ts` | **new**: unit tests for running balance, tie-breaking, Brought-forward balance, subset-filter balance dashing, period totals, and URL schema |
| `src/lib/i18n/messages.en.ts`, `src/lib/i18n/messages.id.ts` | **modify**: add `wallets.activeGroup`, `wallets.archivedReadOnly`, `wallets.ledger.*` (`debit`, `credit`, `balance`, `transfer`, `broughtForward`, `priorTo`, `totalDebit`, `totalCredit`, `closingBalance`, `filteredNet`, `subsetBalanceNote`, `sortNewest`, `sortOldest`), and `entries.addToWallet`, `entries.lockedToWallet` |

## Design

1. **URL search schema for `/wallets/$walletId` (`src/lib/ledger/accounting.ts`).** Holds both ledger filters/sort and URL-backed overlay state (`add` or `entry`) so browser Back closes the `AddEntryOverlay` / `EditEntryOverlay` naturally and Home's quick `+` card button can link directly to `/wallets/$walletId?add=expense`:

```ts
// src/lib/ledger/accounting.ts (new)
import { z } from 'zod'
import { compareStrings } from './compare'
import { dayKeyInZone, foldSearchText } from './text-time'
import type { Entry } from './types'

export const walletLedgerSearchSchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  type: z.enum(['income', 'expense', 'transfer']).optional().catch(undefined),
  tags: z.array(z.string()).optional().catch(undefined),
  q: z.string().optional().catch(undefined),
  sort: z.enum(['desc', 'asc']).optional().catch(undefined),
  add: z.enum(['expense', 'income', 'transfer']).optional().catch(undefined),
  entry: z.string().optional().catch(undefined),
})

export type WalletLedgerSearch = z.infer<typeof walletLedgerSearchSchema>
```

   `cleanWalletLedgerSearch(search)` strips empty strings, empty `tags: []`, and default `sort: 'desc'` so URLs remain minimal.

2. **Deterministic chronological accounting calculation (`computeWalletLedger`).**

```ts
// src/lib/ledger/accounting.ts (new — core contract)
export interface WalletLedgerRow {
  entry: Entry
  /** Positive hundredths when entry.kind === 'income' (incl. incoming transfer half), else 0. */
  debit: number
  /** Positive hundredths when entry.kind === 'expense' (incl. outgoing transfer half), else 0. */
  credit: number
  /** True historical wallet balance after this entry; null when subset filters hide intermediate rows. */
  balance: number | null
}

export interface WalletLedgerResult {
  rows: WalletLedgerRow[]
  totalDebit: number
  totalCredit: number
  /** totalDebit - totalCredit over matched rows. */
  net: number
  /** True balance at end of filtered date window, or `net` when `hasSubsetFilter` is true. */
  closingBalance: number
  /** Current total balance of the wallet across all non-deleted entries (unfiltered). */
  walletBalance: number
  /** Cumulative balance of entries strictly before `filters.from` (0 when none). */
  broughtForward: number
  /** True only when `filters.from` is set, at least one non-deleted entry occurred before `from`, and `!hasSubsetFilter`. */
  showBroughtForward: boolean
  /** True when `type`, non-empty `tags`, or non-empty `q` is active. */
  hasSubsetFilter: boolean
}

export function computeWalletLedger(
  entries: readonly Entry[],
  walletId: string,
  filters: Omit<WalletLedgerSearch, 'add' | 'entry'> = {},
  timeZone?: string,
): WalletLedgerResult
```

   Execution order inside `computeWalletLedger`:
   - Filter `entries` to `e.walletId === walletId && !e.deleted`.
   - Sort chronologically by `compareStrings(a.occurredAt, b.occurredAt) || compareStrings(a.createdAt, b.createdAt) || compareStrings(a.id, b.id)`. This guarantees that two entries recorded in the same minute have an identical running-balance sequence whether displayed `desc` or `asc`.
   - Walk chronologically from `running = 0`:
     - Compute `delta = e.kind === 'income' ? e.amount : -e.amount` and advance `running += delta`.
     - After the loop, `walletBalance = running`.
     - During the loop, if `filters.from` or `filters.to` is set, compute `day = dayKeyInZone(e.occurredAt, zone)`:
       - If `filters.from && day < filters.from`, set `broughtForward = running`, `hasPriorEntries = true`, and skip adding to `inDateWindow`.
       - If `filters.to && day > filters.to`, skip adding to `inDateWindow` (note `walletBalance` still counts it!).
       - Otherwise push `{ entry: e, debit, credit, trueBalance: running }` into `inDateWindow`.
   - Determine `hasSubsetFilter = Boolean(filters.type || (filters.tags && filters.tags.length > 0) || (filters.q && filters.q.trim() !== ''))`.
   - Filter `inDateWindow` by `type` (`'transfer'` → `e.transferId !== null`; `'income' | 'expense'` → `e.kind === filters.type && e.transferId === null`), `tags` (every tag included), and `q` (`foldSearchText` on `description` or any tag).
   - Sum `totalDebit` and `totalCredit` across matched rows.
   - Set `closingBalance = hasSubsetFilter ? totalDebit - totalCredit : (inDateWindow.length > 0 ? inDateWindow[inDateWindow.length - 1].trueBalance : broughtForward)`.
   - Map each matched item to `WalletLedgerRow` with `balance: hasSubsetFilter ? null : item.trueBalance`.
   - If `(filters.sort ?? 'desc') === 'desc'`, reverse `rows` (exact reverse of the chronological tie-broken order); otherwise keep `asc`.

## Tests

| File | Interface under test | Setup → action → expected |
|---|---|---|
| `src/lib/ledger/accounting.test.ts` (**new**) | `computeWalletLedger`, `walletLedgerSearchSchema`, `cleanWalletLedgerSearch` | (a) Unfiltered wallet with income `+850_000`, expense `−186_000`, outgoing transfer `−150_000` → `walletBalance === 514_000`, newest-first `rows` have `balance` `[514_000, 664_000, 850_000]`, `debit`/`credit` populated per cashbook convention, `showBroughtForward === false`. (b) `sort: 'asc'` reverses row order while keeping each entry's `balance` identical (`[850_000, 664_000, 514_000]`). (c) Same `occurredAt` timestamp on two entries → tie-broken deterministically by `createdAt` then `id` in both `asc` and `desc`. (d) Date range `{ from: '2026-12-11', to: '2026-12-12' }` with `Asia/Jakarta` timezone when older Dec 02–10 entries exist → `showBroughtForward === true`, `broughtForward` equals exact Dec 10 closing balance, `closingBalance === broughtForward + totalDebit - totalCredit`, while `walletBalance` still reflects any Dec 13+ entries. (e) Date range `{ from: '2026-12-01' }` when no entries exist before Dec 01 → `showBroughtForward === false`. (f) Subset filter `{ tags: ['dapur'] }`, `{ type: 'expense' }`, or `{ q: 'pasar' }` (with or without `from`) → `hasSubsetFilter === true`, `showBroughtForward === false`, every row has `balance === null`, and `totalDebit`/`totalCredit`/`net` reflect the matched subset. (g) Malformed search params `{ from: 'bad', sort: 'sideways', add: 'loan' }` parse safely to `{}` without throwing. |
| `src/lib/i18n/messages.test.ts` (existing) | `en`, `id` | Verifies every new accounting and overlay key exists with identical structure and non-empty strings in both English and Bahasa Indonesia. |

```bash
npm test && npm run typecheck
```

## Done when

1. `computeWalletLedger` computes deterministic chronological running balances, cashbook Debit/Credit columns, date-filtered Brought-forward balances, dashed (`null`) subset-filter balances, and period totals with zero JSX or `src/features/` dependencies.
2. `walletLedgerSearchSchema` validates URL filters, sort direction, and `add`/`entry` overlay params safely with Zod v4 `.catch()`.
3. English and Bahasa Indonesia message dictionaries contain all v2 accounting and overlay strings and pass `messages.test.ts`.
4. `npm test` and `npm run typecheck` pass.
