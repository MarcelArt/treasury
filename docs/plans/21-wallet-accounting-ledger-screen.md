# 21 · Wallet accounting-book ledger screen (`/wallets/$walletId`) and `/wallets` overview

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** `/wallets/$walletId` becomes a full-width workspace (retiring the old `384px` side-pane squeeze) following Direction A ("Linear Compact"): a `44px` single-line header with inline wallet balance and `+ Add entry` trigger, a URL-backed date-range + search/type/tag filter bar available on Desktop, Tablet, and Phone, a 7-column **Accounting-Book `Table`** (`Date`, `Description`, `Tags`, `Transfer`, `Debit`, `Credit`, `Balance`) on Tablet and Desktop (`>= 768px`), compact stacked ledger rows with running balance on Phone (`< 768px`), a **Brought-forward balance** boundary row on date-filtered views, dashed (`—`) balances when subset filters hide intermediate rows, and a pinned **Period Summary** (`Total debit`, `Total credit`, `Closing balance`). `/wallets` renders a clean full-width compact wallets overview.

**Prerequisites:** [18](18-three-tier-app-shell.md) (three-tier shell, `ScreenHeader`), [19](19-accounting-ledger-engine.md) (`computeWalletLedger`, `walletLedgerSearchSchema`), [20](20-wallet-scoped-entry-overlays.md) (`AddEntryOverlay`, `EditEntryOverlay`).

**Ends when:** Selecting any wallet opens its full-width accounting ledger, all filters and sorting live in the URL across Desktop, Tablet, and Phone, `+ Add entry` and row clicks open `AddEntryOverlay` / `EditEntryOverlay` in place, and `npm test` and `npm run typecheck` pass.

## Starting point

- `src/routes/_app/wallets.tsx` wraps `<Outlet />` in `WalletsLayout`, which forces `md:grid-cols-[minmax(0,1fr)_384px]` and squeezes `WalletDetail` into a `384px` right column.
- `src/features/wallets/WalletDetail.tsx` renders a large skeuomorphic `readout` balance box, raised `.key` pills, and `<EntryList showWallet={false} />` (grouped by day, signed single-column amount, no Debit/Credit split, no running balance, no filters).
- `src/routes/_app/wallets/$walletId.tsx` has no `validateSearch` schema.
- `@tanstack/react-table` `9.3.1` is installed (`tableFeatures`, `createColumnHelper`, `useTable`, `<table.FlexRender>` — see `node_modules/@tanstack/react-table/skills/getting-started/SKILL.md`).

Files to create or modify:

| Path | Change |
|---|---|
| `src/routes/_app/wallets.tsx` | **modify**: render `<Outlet />` directly without the `384px` `WalletsLayout` split |
| `src/routes/_app/wallets/index.tsx` | **modify**: render the full-width compact `WalletsScreen` (`/wallets`) |
| `src/routes/_app/wallets/$walletId.tsx` | **modify**: add `validateSearch: walletLedgerSearchSchema` and pass `search` + `onSearchChange` into `WalletDetail` |
| `src/features/wallets/WalletsLayout.tsx` | **delete** (replaced by `WalletsScreen` in `WalletList.tsx` and full-width `WalletDetail.tsx`) |
| `src/features/wallets/WalletList.tsx` | **modify**: full-width compact `WalletsScreen` (`44px` `ScreenHeader` with `+ New wallet` button, bordered `Card` table/list of active wallets with currency badge, negative warning badge, quick `+` add-entry link, and collapsible `Archived (n)` section) |
| `src/features/wallets/WalletForm.tsx`, `CurrencyPicker.tsx`, `WalletForm.test.tsx`, `CurrencyPicker.test.tsx` | **modify**: migrate to compact `shadcn` `Dialog` / `Drawer`, `FieldGroup` + `Field`, `Input`, `Popover`, and `Button` |
| `src/features/wallets/WalletFilterBar.tsx` | **new**: inline compact filter bar on `>= 768px` (debounced search `Input`, Date Range presets `This month` / `Last month` / `Last 30 days` + custom `from`–`to` `Popover`, `Type` `ToggleGroup`, `Tags` `Popover`, `Sort` button, `Reset`) + compact search/date bar and filter `Drawer` on `< 768px` |
| `src/features/wallets/WalletLedgerTable.tsx` | **new**: `@tanstack/react-table` v9 + `shadcn` `<Table>` 7-column accounting book (`>= 768px`), Brought-forward row, subset-filter notice, and pinned Period Summary footer |
| `src/features/wallets/WalletLedgerMobileList.tsx` | **new**: Phone (`< 768px`) 3-cell period summary strip, Brought-forward row, and stacked compact ledger rows showing signed amount over running balance (`—` when subset-filtered) |
| `src/features/wallets/WalletDetail.tsx`, `WalletDetail.test.tsx` | **modify**: Direction A `44px` inline-balance header, archived read-only state, `WalletFilterBar`, responsive `WalletLedgerTable` / `WalletLedgerMobileList`, `Show more` pagination (100 rows), and URL-driven `AddEntryOverlay` (`?add=`) + `EditEntryOverlay` (`?entry=`) |

## Design

1. **Route & URL state (`src/routes/_app/wallets/$walletId.tsx`).**

```tsx
// src/routes/_app/wallets/$walletId.tsx (modify)
import { createFileRoute } from '@tanstack/react-router'
import { cleanWalletLedgerSearch, walletLedgerSearchSchema } from '#/lib/ledger/accounting'
import { WalletDetail } from '#/features/wallets/WalletDetail'

export const Route = createFileRoute('/_app/wallets/$walletId')({
  validateSearch: walletLedgerSearchSchema,
  component: WalletPage,
})

function WalletPage() {
  const { walletId } = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <WalletDetail
      walletId={walletId}
      search={search}
      onSearchChange={(next, opts) =>
        void navigate({ search: cleanWalletLedgerSearch(next), replace: opts?.replace })
      }
      onDeleted={() => void navigate({ to: '/wallets', replace: true })}
    />
  )
}
```

2. **Direction A `44px` Wallet Topbar (`src/features/wallets/WalletDetail.tsx`).**
   - Left side: desktop sidebar toggle (via `ScreenHeader`), mobile/tablet compact wallet switcher (`DropdownMenu` of active wallets + back link to `/wallets`), wallet name (`15px` semibold), `<Badge variant="outline">{wallet.currency}</Badge>`, `<Badge variant="secondary">{m.wallets.archivedTag}</Badge>` when archived, and inline live balance (`<AmountText amount={ledger.walletBalance} currency={wallet.currency} tone="balance" className="text-[15px] font-semibold" />` plus `<Badge variant="outline" className="border-expense text-expense">` `"Below zero"` when `< 0`).
   - Right side: compact `Edit` (`Button variant="outline" size="sm"`), `Archive` / `Unarchive`, `Delete` (only when `entries.length === 0`, or disabled with tooltip/hint), and — **only when `!wallet.archived`** — the mustard commit button:
     `<Button size="sm" onClick={() => onSearchChange({ ...search, add: 'expense' })}><PlusIcon data-icon="inline-start" />{m.nav.add}</Button>`.

3. **Accounting-Book `Table` with `@tanstack/react-table` v9 (`src/features/wallets/WalletLedgerTable.tsx`).** Keep `features` and column helper stable at module scope per the `@tanstack/react-table` v9 skill:

```tsx
// src/features/wallets/WalletLedgerTable.tsx (new — v9 table setup excerpt)
import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table'
import type { WalletLedgerRow } from '#/lib/ledger/accounting'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '#/components/ui/table'

const features = tableFeatures({})
const columnHelper = createColumnHelper<typeof features, WalletLedgerRow>()
```

   Define the 7 columns:
   - **`date`**: header is a sort-toggle button (`Date` + arrow icon flipping `sort` between `'desc'` and `'asc'`); cell formats `entry.occurredAt` as short local date + 24h time (`tabular-nums text-muted-foreground whitespace-nowrap`).
   - **`description`**: `font-medium text-foreground`.
   - **`tags`**: renders `entry.tags` as compact `<Badge variant="outline">` chips (clicking a tag chip toggles it in `search.tags`, or opens the row on row click; `—` in `text-muted-foreground` when empty).
   - **`transfer`**: when `entry.transferId !== null`, renders `<Badge variant="secondary" className="bg-transfer-muted">` with `ArrowLeftRightIcon` and `To <Wallet>` / `From <Wallet>` (matched across all wallets via `useTransferCounterparts`, same O(1) + fallback Dexie batch pattern as `EntryList`); otherwise `—`.
   - **`debit`**: right-aligned `tabular-nums`; when `row.debit > 0`, `<AmountText amount={row.debit} currency={wallet.currency} tone="plain" className="font-medium text-income" />`, else `—`.
   - **`credit`**: right-aligned `tabular-nums`; when `row.credit > 0`, `<AmountText amount={row.credit} currency={wallet.currency} tone="plain" className="font-medium text-expense" />`, else `—`.
   - **`balance`**: right-aligned `tabular-nums`; when `row.balance !== null`, `<AmountText amount={row.balance} currency={wallet.currency} tone="balance" className="font-semibold" />`, else `<span className="text-muted-foreground">—</span>`.

   **Brought-forward row placement:** When `ledger.showBroughtForward` is `true` and `search.from` is set, render a muted boundary `<TableRow className="bg-muted/35">` showing `search.from` in `Date`, `m.wallets.ledger.broughtForward` + `m.wallets.ledger.priorTo(formattedFrom)` spanning `Description..Transfer`, `—` in `Debit` and `Credit`, and `ledger.broughtForward` in `Balance`. Place it **after** the entry rows when `sort !== 'asc'` (newest-first) and **before** the entry rows when `sort === 'asc'` (oldest-first).

   **Pinned Period Summary footer:** At the bottom of the bordered `<Card>` wrapping the table, render a compact footer bar (`border-t border-border bg-muted/40 px-3 py-2 text-xs`) displaying `m.history.entryCount(ledger.rows.length)`, `Brought-forward` (when `showBroughtForward`), `Total debit` (`text-income`), `Total credit` (`text-expense`), and `Closing balance` (or `Filtered net` when `ledger.hasSubsetFilter`). Paginate displayed rows by `100` (`Show more`), while `ledger` totals always cover all matched rows.

4. **Phone Stacked Ledger (`src/features/wallets/WalletLedgerMobileList.tsx`).** Rendered below `768px` (`!useIsTablet()`): a 3-column summary strip (`Total debit | Total credit | Closing balance`), optional subset-filter notice, and a bordered `Card` list where each row button opens `?entry=<id>` and shows `description` + `date/time` + `⇄` transfer / tag badges on the left, and signed `AmountText` (`tone={entry.kind}`) stacked above the running balance (`text-xs text-muted-foreground`, or `—`) on the right, plus the Brought-forward row at the chronological boundary.

## Tests

| File | Interface under test | Setup → action → expected |
|---|---|---|
| `src/features/wallets/WalletDetail.test.tsx` (**modify**) | `WalletDetail` on Desktop (`>=768px`) and Phone (`<768px`) | (a) Desktop (`matchMedia` `>=768px`): renders the 7 accounting column headers (`Date`, `Description`, `Tags`, `Transfer`, `Debit`, `Credit`, `Balance`), formats an income in `Debit` (`—` in `Credit`), an expense in `Credit` (`—` in `Debit`), a transfer half with `To <Wallet>`, and each row's exact running `Balance`, plus Period Summary totals. (b) Date-range filter `{ from: '2026-01-10', to: '2026-01-20' }` with an older Jan 05 entry: renders the `Brought-forward balance` row with Jan 05's balance, and `Closing balance` equals `broughtForward + totalDebit - totalCredit`. (c) Subset filter `{ tags: ['dapur'] }`: hides `Brought-forward balance`, renders `—` in every row's `Balance` cell, and shows `subsetBalanceNote`. (d) Clicking `Date` sort header calls `onSearchChange` with `sort: 'asc'` and reverses row order. (e) Phone (`matchMedia` `<768px`): renders compact stacked rows with signed amounts and running balances, opens the mobile filter `Drawer` to set a date preset, and clicking `+ Add entry` opens the `AddEntryOverlay` `Drawer` locked to this wallet. (f) Archived wallet: hides `+ Add entry`, shows `Archived` badge and `Unarchive`, and clicking an existing row still opens `EditEntryOverlay`. (g) Wallet edit, archive/unarchive, and empty-only delete continue to pass. |

```bash
npm test && npm run typecheck
```

**Manual check (`npm run dev`):**
1. At `1440×900`, open `/wallets/<id>`, toggle `This month` vs a custom 2-day range to see the Brought-forward row appear, click a tag filter to see `Balance` dash to `—`, and click `+ Add entry` to add an entry and watch `Debit`/`Credit`, `Balance`, and the sidebar wallet balance update live. Repeat at `820×600` (tablet icon rail + accounting table) and `390×844` (mobile stacked rows + filter Drawer).

## Done when

1. `/wallets/$walletId` renders full-width (no `384px` side pane) with Direction A's `44px` inline-balance header and wallet-scoped `+ Add entry` trigger (hidden on archived wallets).
2. Tablet and Desktop (`>= 768px`) display the 7-column accounting-book `Table` (`Date`, `Description`, `Tags`, `Transfer`, `Debit`, `Credit`, `Balance`) with sortable Date order and Period Summary footer.
3. Phone (`< 768px`) displays the period summary strip, mobile date/filter bar + `Drawer`, and compact stacked ledger rows with running balance.
4. Date-range filters show the Brought-forward balance row when older entries exist, and subset filters (`type`, `tags`, `q`) dash per-row running balances to `—`.
5. `npm test` and `npm run typecheck` pass.
