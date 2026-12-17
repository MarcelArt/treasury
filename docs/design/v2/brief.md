# Treasury v2 design brief — Compact shadcn/ui & Accounting Ledger

This brief is the shared input for every v2 design direction. It supersedes the v1 skeuomorphic "Rechner" surface treatment while keeping Treasury's functional warm-stone / charcoal + mustard / sage / terracotta colour palette. Words follow [CONTEXT.md](../../../CONTEXT.md): wallet, archived wallet, entry, income, expense, debit, credit, transfer, amount, balance, brought-forward balance, tag, occurred at.

## What changed in v2

1. **Flat, compact `shadcn/ui` foundation (no skeuomorphism).** All 3D raised keys, convex gradients, recessed LCD readout windows, and thick pill shadows are retired. Surfaces use flat `1px` borders, compact `6–8px` radii, `h-8`/`h-9` (`32–36px`) desktop controls (with `≥ 44px` touch targets on phone), and tight `12–16px` container padding.
2. **Three responsive tiers (Phone, Tablet, Desktop).**
   - **Phone (`< 768px`)**: Compact 5-destination bottom navigation bar, no floating `+` FAB, no `150px` bottom dead zone.
   - **Tablet (`768px – 1023px`)**: Slim `56px` icon-rail navigation + full-width workspace.
   - **Desktop (`≥ 1024px`)**: Collapsible `shadcn Sidebar` listing primary destinations **and** active wallets for 1-click switching, paired with an uncapped full-width data workspace.
3. **Wallet-scoped entry creation via `Dialog` / `Drawer` + standard decimal input.**
   - Users select a wallet first (`/wallets/$walletId`, or click a wallet card's quick `+` button on Home which opens that wallet with Add Entry open). Global `+` and full-page `/entries/new` calculator screens are retired.
   - Add/Edit Entry opens as a compact `shadcn Dialog` on Desktop/Tablet and bottom `Drawer` on Phone.
   - The 3D calculator keypad is replaced everywhere by a compact decimal `InputGroup` (currency prefix + `inputMode="decimal"`).
   - Wallet is locked to the current wallet (and locked as `From` source for Transfers, choosing only `To`). Archived wallets hide/disable `Add entry`.
4. **Accounting-Book Wallet Ledger (`/wallets/$walletId`).**
   - **Desktop & Tablet (`≥ 768px`)**: Ruled accounting `Table` with `Date`, `Description`, `Tags`, `Transfer` (`⇄ To/From <Wallet>`), `Debit` (income / incoming transfer), `Credit` (expense / outgoing transfer), and `Balance` columns in tabular numerals.
   - **Phone (`< 768px`)**: Compact stacked ledger rows showing description, date/time, tags/transfer indicator, signed amount, and running balance.
   - **Running balance & filters**: True wallet balance from `0`, newest-first by default (sortable). URL-backed Date Range filter (`This month`, `Last month`, `Last 30 days`, custom `from`–`to`) plus search, type, and tag filters on all viewports.
   - **Brought-forward & subset rules**: Date-range-only views that hide older entries display a **Brought-forward balance** boundary row. Subset filters (`tags`, `type`, `q`) dash (`—`) per-row `Balance` and hide Brought-forward so balances never look discontinuous. A compact **Period Summary** shows `Total Debit`, `Total Credit`, and `Closing Balance`.

## Views every direction shows (Light & Dark, EN & ID)

Each direction's `index.html` renders four interactive devices in **both Light and Dark** (and toggles live between English and Bahasa Indonesia, including `?lang=id`):

1. **Desktop Wallet Accounting Ledger (`1280×760` in `BrowserWindow`)**: Collapsible sidebar with active wallets list, `Pribadi (IDR)` selected, filter toolbar (date range toggleable to show Brought-forward balance, tag filter toggleable to show `—` balance rule, sort toggle, search), Period Summary (`Total Debit`, `Total Credit`, `Closing Balance`), accounting table (`Date | Description | Tags | Transfer | Debit | Credit | Balance`), and interactive `Add Entry` `Dialog`.
2. **Desktop Home Dashboard (`1280×620` in `BrowserWindow`)**: Multi-column desktop dashboard with per-currency totals (`IDR` and `USD`), 4-column wallet cards grid (including `Sewa rumah` negative warning and per-card quick `+` shortcut), and compact recent entries table (`Date | Wallet | Description | Debit | Credit`).
3. **Tablet Icon-Rail + Add Entry Dialog (`900×600` tablet frame)**: Slim `56px` icon rail + compact accounting table with the wallet-scoped `Add Entry` `shadcn Dialog` open (`Expense | Income | Transfer` toggle, decimal `InputGroup`, locked wallet, description, tags, occurred at).
4. **Phone Wallet Ledger + Bottom Drawer (`390×844` `IosFrame`)**: Compact header, mobile date/filter bar, period summary strip, stacked ledger rows with running balance, 5-tab bottom nav (no FAB), and toggleable bottom `Drawer` for `Add Entry` and `Filters`.

## Shared sample data (`shared/treasury-v2-sample.js`)

Today is Saturday 12 December 2026. Every wallet starts at zero and its entries sum to its exact balance:

| Wallet | Currency | Entries | Closing balance |
|---|---|---|---|
| Pribadi | IDR | 9 entries (2 Dec – 12 Dec) | Rp 4.812.500 |
| Katering | IDR | 6 entries (3 Dec – 12 Dec) | Rp 12.340.000 |
| Sewa rumah | IDR | 4 entries (4 Dec – 12 Dec) | −Rp 1.250.000 (below zero) |
| Dollar savings | USD | 3 entries (1 Dec – 11 Dec) | US$1.240,50 / $1,240.50 |

Totals across active wallets: **IDR 15,902,500** (`Rp 15.902.500`) and **USD $1,240.50** (`US$1.240,50`).
