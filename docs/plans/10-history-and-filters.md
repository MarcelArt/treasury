# 10 · History with filters

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** `/history` lists every entry, newest first and grouped by day. It filters by **wallet**, **type** (income, expense, transfer), **tags**, **date range** and **text search** over description and tags. The filters live in the URL, so they survive a reload and the back button. Long lists grow with "Show more". On tablets the list and the selected entry's editor sit side by side.

**Prerequisites:** [09](09-transfers.md) (the transfer type filter and the transfer editor).

**Ends when:** every filter combination works, and the tablet split edits entries in place.

## Starting point

- `src/routes/_app/history.tsx` is the placeholder from step 03. Home's "See all" (step 08) links to it.
- `EntryList` (step 08) groups entries by day, and `EntryRow` links to `/entries/$entryId`.
- `EditEntryScreen({ id })` (steps 08–09) edits any entry, picking `EntryForm` or `TransferForm`.
- `useAllEntries`, `useWallets({ includeArchived: true })` and `useTags` come from step 05.
- Search parameters use Zod v4 directly with `.catch()`, as in step 08.

Files:

| Path | Change |
|---|---|
| `src/features/history/history-filters.ts` | **new**: `historySearchSchema`, `HistoryFilters`, `filterEntries()` |
| `src/features/history/HistoryScreen.tsx` | **new** |
| `src/features/history/FilterSheet.tsx`, `ActiveFilterChips.tsx` | **new** |
| `src/features/entries/EditEntryScreen.tsx` | **modify**: optional `onDone` prop (default: navigate back), so History can embed it |
| `src/routes/_app/history.tsx` | **modify** |
| `src/features/entries/EntryList.tsx` | **modify**: optional `onSelect(id)` and `selectedId` for the split view |
| `src/lib/i18n/messages.{en,id}.ts` | **modify**: `history` section |

## Design

1. **Search schema and filter function.** Dates are local calendar days. `from` and `to` are inclusive and stored as `YYYY-MM-DD`.

```ts
// src/features/history/history-filters.ts (new)
export const historySearchSchema = z.object({
  wallet: z.string().optional().catch(undefined),
  type: z.enum(['income', 'expense', 'transfer']).optional().catch(undefined),
  tags: z.array(z.string()).optional().catch(undefined),        // entry must have ALL selected tags
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  q: z.string().optional().catch(undefined),
  entry: z.string().optional().catch(undefined),                // selected entry (tablet split)
})
export type HistoryFilters = z.infer<typeof historySearchSchema>

/** Pure: returns non-deleted entries matching every set filter, newest occurredAt first.
 *  type 'income' / 'expense' EXCLUDE transfer halves; type 'transfer' = only entries with transferId.
 *  q matches description or any tag, case- and accent-insensitive (NFD, strip \p{Diacritic}). */
export function filterEntries(entries: Entry[], filters: HistoryFilters, timeZone?: string): Entry[]
```

   The route uses `validateSearch: historySearchSchema` and renders `<HistoryScreen filters={Route.useSearch()} onFiltersChange={(next, opts) => navigate({ search: next, replace: opts?.replace })} />` (the step 02 convention). The text box calls `onFiltersChange({ ...filters, q }, { replace: true })` after a 250 ms debounce, so typing doesn't flood the history stack.

2. **Screen layout.**
   - A search box at the top, a "Filters" button with a count badge, and the active filter chips. Each chip removes its own filter, and "Clear all" removes them all.
   - `FilterSheet` holds:
     - Wallet: all wallets, archived ones included and marked "(archived)", so their history can still be found.
     - Type: three options plus "Any".
     - Tags: multi-select from `useTags`.
     - Date range: two `type="date"` inputs, plus shortcuts for This month, Last month, and Last 30 days.
   - The result count shows, e.g. "48 entries".
   - The list renders 100 rows at first, and each "Show more" press adds 100. Changing any filter resets it to 100.
   - Empty result: "No entries match these filters" with a Clear-filters button.

3. **Tablet split** (`md:` and up). Picking a row sets `?entry=<id>` instead of navigating. The right pane renders `<EditEntryScreen id={filters.entry} amountMode="field" onDone={() => onFiltersChange({ ...filters, entry: undefined }, { replace: true })} />`. The pane is too narrow for the keypad, so the amount is the text-field variant from step 08 (DESIGN.md "AmountInput and Keypad"). `EntryList` highlights the selected row. On phones (below `md`), rows keep linking to `/entries/$entryId`. Detect the breakpoint with `matchMedia('(min-width: 768px)')` in a `useIsTablet()` hook (**new**, `src/features/shell/use-is-tablet.ts`).

## Tests

| File | Setup → action → expected |
|---|---|
| `src/features/history/history-filters.test.ts` (**new**; factory entries in two wallets with a transfer pair) | (a) `{}` → all non-deleted entries, newest first. (b) `{ wallet: A }` → only A, transfer half included. (c) `{ type: 'expense' }` → expenses without `transferId`. (d) `{ type: 'transfer' }` → only the two halves. (e) `{ tags: ['food','family'] }` → only entries with both tags. (f) `{ from: '2026-02-01', to: '2026-02-28' }` with TZ=Asia/Jakarta → an entry at `2026-01-31T17:30:00Z` (Feb 1 local) is included and one at `2026-02-28T17:30:00Z` (Mar 1 local) is excluded. (g) `{ q: 'kopi' }` matches the description "Kopi Susu" and the tag `kopi`; `{ q: 'cafe' }` matches "Café". (h) A deleted entry never matches. |
| `src/features/history/historySearchSchema.test.ts` (**new**) | `{ type: 'bogus', from: '12/01/2026' }` parses to `{ type: undefined, from: undefined }`, so there is no crash. |
| `src/features/history/HistoryScreen.test.tsx` (**new**; `renderApp(<Harness />)`, where `Harness` keeps `filters` in `useState` and passes a spied `onFiltersChange` that also sets the state; 250 seeded entries) | (a) 100 rows render. "Show more" → 200. (b) Type `kopi` with fake timers and advance 250 ms → `onFiltersChange` is called once with `q: 'kopi'` and `{ replace: true }`, and only matching rows remain. (c) Open the filter sheet and pick type Transfer → a chip "Transfer" appears; removing the chip calls `onFiltersChange` without `type`. (d) Initial `filters = { type: 'income', wallet: A }` → only A's non-transfer incomes are listed on first render. (e) `matchMedia` mocked to tablet: clicking a row calls `onFiltersChange` with `entry: <id>`, and the editor pane appears with that description. |

```bash
npm test
```

**Manual check (URL state):** reload `/history?type=income` and press Back after changing a filter. The filters follow the URL.

**Manual check:** at 1024×768, open History, filter by a tag and This month, and select an entry. Edit it in the right pane, save, and the row updates without leaving History. Copy the URL into a new tab: the same filters are applied.

## Done when

1. History shows every non-deleted entry, newest first and grouped by day.
2. Filters for wallet, type (income / expense / transfer), tags (all must match), inclusive local date range and accent-insensitive text search work alone and together.
3. Filters live in the URL and survive reload and back navigation.
4. Lists grow by 100 with "Show more". Tablets edit the selected entry in a side pane, and phones open the full-screen editor.
5. `npm test` and `npm run typecheck` pass.
