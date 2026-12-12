# 11 · Monthly summary

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** `/summary` shows a chosen month for all wallets or a single wallet:
- **income**, **expense** and **net** per currency
- an **expense tag breakdown**
- a **6-month income vs. expense bar chart** for one currency

All-wallet figures leave transfers out; single-wallet figures include them ([ADR-0004](../adr/0004-transfers-as-linked-entry-pairs.md)).

**Prerequisites:** [10](10-history-and-filters.md), because tag rows link to History's typed search parameters. That step brings in [09](09-transfers.md). The summary math is from [04](04-ledger-domain-rules.md).

**Ends when:** the summary screen matches the domain functions for every scope, in both languages and both themes.

## Starting point

- `src/routes/_app/summary.tsx` is the placeholder from step 03.
- `monthlySummary`, `tagBreakdown`, `monthSeries` and `monthKey` are in `src/lib/ledger/summary.ts` (step 04), with transfer handling already tested.
- `AmountText` is from step 07, and `useAllEntries` / `useWallets({ includeArchived: true })` from step 05.
- Before building the chart, load the `dataviz` skill for colours, marks and accessibility. Its colours must map onto the `DESIGN.md` tokens `--color-income` and `--color-expense` and work in both themes.
- No charting library is installed. One bar chart doesn't justify one, so the chart is a small SVG component.

Files:

| Path | Change |
|---|---|
| `src/features/summary/summary-search.ts` | **new**: `summarySearchSchema` |
| `src/features/summary/SummaryScreen.tsx` | **new** |
| `src/features/summary/MonthSwitcher.tsx` | **new**: ‹ month › with "This month" |
| `src/features/summary/CurrencyCards.tsx`, `TagBreakdown.tsx` | **new** |
| `src/features/summary/MonthlyBarChart.tsx` | **new**: SVG chart |
| `src/routes/_app/summary.tsx` | **modify**: `validateSearch: summarySearchSchema`; renders `<SummaryScreen search={…} onSearchChange={…} />` |
| `src/lib/i18n/messages.{en,id}.ts` | **modify**: `summary` section |

## Design

1. **Search parameters.** `month` defaults to the current local month. `currency` picks the chart series and defaults to the first currency that has activity in the scope.

```ts
// src/features/summary/summary-search.ts (new)
export const summarySearchSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/).optional().catch(undefined),
  wallet: z.string().optional().catch(undefined),
  currency: z.string().regex(/^[A-Z]{3}$/).optional().catch(undefined),
})
```

2. **Data flow.** All of this is computed with `useMemo` from the live entries:

```tsx
const scope = { month: search.month ?? monthKey(new Date().toISOString()), walletId: search.wallet }
const cards = monthlySummary(entries, wallets, scope)            // [{ currency, income, expense, net }]
const tags = tagBreakdown(entries, wallets, scope)               // [{ currency, tag, total }]
const series = monthSeries(scope.month, 6).map((month) => {
  const row = monthlySummary(entries, wallets, { ...scope, month }).find((r) => r.currency === chartCurrency)
  return { month, income: row?.income ?? 0, expense: row?.expense ?? 0 }
})
```

3. **Layout.**
   - **Top bar:** `MonthSwitcher` plus a wallet picker ("All wallets" or one wallet, archived ones included).
   - **Info note:** in All-wallets mode, a note reads "Transfers between wallets aren't counted here."
   - **Currency cards:** one card per currency with Income, Expense and Net. Net is shown with its sign and coloured by sign.
   - **Tag breakdown:** grouped by currency. Each row shows the tag (untagged expenses appear as "Untagged"), its total, and its share of that currency's expense as a thin bar.
     - The rows are sorted by total, largest first.
     - Each row links to `/history?tags=[tag]&from=…&to=…`, and to `&wallet=` when a wallet is selected. This lets the person drill down.
     - Tags can overlap (one entry can carry several), so the rows can add up to more than the total expense. A footnote says so.
   - **Chart:** six months of paired income and expense bars for `chartCurrency`.
     - It has a currency switch when the scope has more than one currency.
     - Month labels come from `Intl.DateTimeFormat(intlLocale, { month: 'short' })`.
     - It needs `role="img"` with an `aria-label` that summarizes the values, plus a visually hidden `<table>` with the same numbers.
     - It shows no tooltip on phones; tapping a bar sets `month`.
   - **Empty month:** "No income or expenses in ‹December 2026›" (localized).

```tsx
// src/features/summary/MonthlyBarChart.tsx (new)
export function MonthlyBarChart(props: {
  series: Array<{ month: string; income: number; expense: number }>   // hundredths
  currency: string
  selectedMonth: string
  onSelectMonth: (month: string) => void
}): JSX.Element
// viewBox-based SVG, width 100%; y scale from 0 to max(income, expense) across series; bars use var(--color-income) / var(--color-expense)
```

## Tests

| File | Setup → action → expected |
|---|---|
| `src/features/summary/SummaryScreen.test.tsx` (**new**; `renderApp(<Harness initial={{ month: '2026-12' }} />)`, where `Harness` keeps the search in state and passes a spied `onSearchChange` (step 02 convention); IDR wallets A and B and USD wallet C. December: A expense 100.000 tagged `food`, B income 1.000.000, transfer A→B 50.000, C expense 10 USD tagged `food`, `travel`) | (a) All wallets → the IDR card has Income 1.000.000, Expense 100.000, Net +900.000 (transfer excluded), and the USD card has Expense 10. (b) `?wallet=A` → the IDR card has Expense 150.000 (transfer included), Income 0, Net −150.000. (c) The tag breakdown (all wallets) lists IDR `food` 100.000 and USD `food` 10 and `travel` 10. (d) Tag row `food` is a link whose `href` decodes to `/history` with search `tags=["food"]`, `from=2026-12-01`, `to=2026-12-31`. (e) The previous-month button → `onSearchChange` is called with `month: '2026-11'`, and the empty state shows. (f) Language `id` → the card labels are in Indonesian and the amount reads `Rp 1.000.000`. |
| `src/features/summary/MonthlyBarChart.test.tsx` (**new**) | (a) Six months → 12 `<rect>` bars. The tallest bar belongs to the largest value. (b) The `aria-label` mentions the selected month's income and expense. (c) Clicking the bar group for `2026-10` → `onSelectMonth('2026-10')`. (d) All zeros → no division by zero (bars have height 0) and an empty-state message. |

```bash
npm test
```

**Manual check:** in dark and light themes at 390×844 and 1024×768, the chart bars, labels and tag bars stay readable (contrast as in `DESIGN.md`). Switching months with ‹ › updates the cards, tags and selected bar together.

## Done when

1. The summary shows income, expense and net per currency for any month, for all wallets (transfers excluded) or one wallet (transfers included).
2. The expense tag breakdown, per currency and excluding transfers, links each tag to the matching filtered History.
3. A six-month income/expense bar chart for one currency is accessible, has a hidden data table, and follows both themes.
4. The month and wallet are kept in the URL.
5. `npm test` and `npm run typecheck` pass.
