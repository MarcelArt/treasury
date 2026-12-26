# Treasury design system (v2 — Compact `shadcn/ui`)

Direction **A · Linear Compact**, approved on 2026-12-17 ([v2/direction-approved.md](v2/direction-approved.md)), superseding the v1 skeuomorphic "A · Rechner" surface system ([direction-approved.md](direction-approved.md)) while keeping Treasury's functional warm-stone / charcoal + mustard / sage / terracotta OKLCH colour palette. Plan steps 17–22 implement this specification. On 2026-12-19 the scale moved one step up (type, controls and navigation chrome, without extra padding), Home became the portfolio hub, and Gold gained its history chart.

**Core principles:**
- **Flat, compact `shadcn/ui` construction.** Zero 3D raised keys, zero convex gradients, zero recessed LCD readout windows, and zero heavy drop shadows. Hierarchy comes from crisp `1px` borders, subtle warm surface steps (`--background` vs `--card` vs `--sidebar` vs `--muted`), and tabular typography.
- **Colour marks function only.** Warm-stone (light) and warm-charcoal (dark) neutrals carry chrome and surfaces. Mustard (`--primary`) marks commit actions (`+ Add entry`, `Save`, `Create wallet`, and `Sync now` while Drive is not connected). Sage (`--income`) marks Debit / Income amounts, and terracotta (`--expense`) marks Credit / Expense amounts and negative-balance warnings.
- **Rows above the fold.** Screen headers are a single `52px` bar (holding inline wallet balance and actions on wallet pages), followed by a compact `12–16px`-padded workspace so accounting rows begin within ~`116px` of the top of the viewport.
- **Bigger type, same density.** Text and controls sit one step above Tailwind's defaults; padding and gaps stay compact. Growing the UI never means adding whitespace.

**Reference prototype:**
- [v2/directions/a/index.html](v2/directions/a/index.html) (`screenshot.png`, `screenshot-dark.png`)
- Shared accounting data & device shells: [v2/shared/treasury-v2-sample.js](v2/shared/treasury-v2-sample.js)

---

## Tokens

Theme state lives on `<html data-theme="light|dark">`, set before first paint by `THEME_BOOT_SCRIPT` and maintained by `applyTheme()` (`src/lib/settings/theme.ts`). Tailwind v4 `@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));` drives `dark:` utilities, while CSS variables switch directly under `[data-theme=dark]`.

All text/surface pairings below are audited at **`6.40:1` to `17.43:1`** WCAG 2.1 contrast in both themes.

**Palettes.** The values below are the **Default** palette. Settings › Palette also offers 24 preset palettes (Catppuccin, Rosé Pine, Tokyo Night, Gruvbox, Everforest, Kanagawa, Solarized, Dracula, One, GitHub, Ayu, Night Owl, Nightfox, Duskfox, Monokai Pro, Material, Flexoki, Iceberg, Vitesse, Tomorrow, Selenized, Melange, PaperColor, Modus), each with a light and a dark variant that follows the System / Light / Dark setting, and a **Custom** palette the person edits. A palette is eight base colours per mode (`src/lib/theme/palettes.ts`): background, surface, text, secondary text, border, accent (`--primary`), income and expense. `deriveTokens()` (`src/lib/theme/tokens.ts`) builds every variable in this table from them, nudging text colours (hue kept) until each reaches 4.5:1 on the fills it sits on; the folio always comes from the palette's dark colours. A non-default palette is a `<style id="treasury-palette">` scoped to `<html data-palette="<id>">`, cached in localStorage so the boot script applies it before first paint. Presets keep a non-green, non-red accent so commit actions never read as income or expense.

| Semantic role | CSS variable (`shadcn/ui`) | Light (`:root`) | Dark (`[data-theme=dark]`) |
|---|---|---|---|
| Workspace background | `--background` | `oklch(0.955 0.005 85)` | `oklch(0.185 0.006 70)` |
| Primary text | `--foreground` | `oklch(0.19 0.008 70)` | `oklch(0.94 0.008 85)` |
| Card / table surface | `--card` | `oklch(0.988 0.003 85)` | `oklch(0.220 0.007 70)` |
| Card text | `--card-foreground` | `oklch(0.19 0.008 70)` | `oklch(0.94 0.008 85)` |
| Dialog / Popover / Menu | `--popover` | `oklch(0.988 0.003 85)` | `oklch(0.230 0.007 70)` |
| Popover text | `--popover-foreground` | `oklch(0.19 0.008 70)` | `oklch(0.94 0.008 85)` |
| Commit action (Mustard) | `--primary` | `oklch(0.80 0.14 86)` | `oklch(0.79 0.14 86)` |
| Text on `--primary` | `--primary-foreground` | `oklch(0.19 0.02 70)` | `oklch(0.19 0.02 70)` |
| Secondary control fill | `--secondary` | `oklch(0.928 0.006 85)` | `oklch(0.265 0.007 70)` |
| Secondary text | `--secondary-foreground` | `oklch(0.19 0.008 70)` | `oklch(0.94 0.008 85)` |
| Muted fill (table header, pills) | `--muted` | `oklch(0.928 0.006 85)` | `oklch(0.265 0.007 70)` |
| Muted label / secondary meta | `--muted-foreground` | `oklch(0.41 0.010 70)` | `oklch(0.74 0.012 80)` |
| Hover / active neutral surface | `--accent` | `oklch(0.920 0.007 85)` | `oklch(0.275 0.008 70)` |
| Text on `--accent` | `--accent-foreground` | `oklch(0.19 0.008 70)` | `oklch(0.94 0.008 85)` |
| Destructive action fill | `--destructive` | `oklch(0.46 0.15 32)` | `oklch(0.56 0.16 32)` |
| Text on `--destructive` | `--destructive-foreground` | `oklch(0.98 0.003 85)` | `oklch(0.98 0.003 85)` |
| 1px hairline border | `--border` | `oklch(0.855 0.008 85)` | `oklch(0.315 0.007 70)` |
| Input border | `--input` | `oklch(0.840 0.009 85)` | `oklch(0.330 0.008 70)` |
| Focus ring | `--ring` | `oklch(0.32 0.012 70)` | `oklch(0.85 0.05 85)` |
| Sidebar background | `--sidebar` | `oklch(0.940 0.006 85)` | `oklch(0.165 0.006 70)` |
| Sidebar text | `--sidebar-foreground` | `oklch(0.19 0.008 70)` | `oklch(0.94 0.008 85)` |
| Sidebar active item | `--sidebar-accent` | `oklch(0.988 0.003 85)` | `oklch(0.235 0.007 70)` |
| Sidebar active text | `--sidebar-accent-foreground` | `oklch(0.19 0.008 70)` | `oklch(0.94 0.008 85)` |
| Sidebar border | `--sidebar-border` | `oklch(0.855 0.008 85)` | `oklch(0.295 0.007 70)` |
| **Debit / Income ink (Sage)** | `--income` | `oklch(0.41 0.095 150)` | `oklch(0.79 0.09 152)` |
| **Credit / Expense ink (Terracotta)** | `--expense` | `oklch(0.44 0.14 32)` | `oklch(0.77 0.11 36)` |
| Subtle transfer badge fill | `--transfer-muted` | `oklch(0.940 0.022 86)` | `oklch(0.265 0.024 86)` |
| Subtle negative warning fill | `--expense-muted` | `oklch(0.940 0.025 32)` | `oklch(0.255 0.032 32)` |

**Browser theme-color meta (`src/lib/settings/theme.ts` & `public/manifest.webmanifest`):**
- Light: `#efede9` (`oklch(0.955 0.005 85)`)
- Dark: `#131210` (`oklch(0.185 0.006 70)`)
- Other palettes use their own light or dark background (the manifest keeps Default's).

---

## Typography

- **Typeface:** **Geist** (`@fontsource-variable/geist`, OFL-1.1), self-hosted in `public/fonts/geist-latin-wght-normal.woff2` and `public/fonts/geist-latin-ext-wght-normal.woff2` so Workbox (`scripts/build-sw.mjs`) precaches fonts for full offline use.
- **Family stack:** `"Geist", system-ui, -apple-system, "Segoe UI", sans-serif`.
- **Tabular numerals:** `font-variant-numeric: tabular-nums` on `body` so every amount, Debit/Credit/Balance column, timestamp, and badge count aligns vertically (Geist's `tnum` keeps commas and periods narrow).
- **Type tokens (`src/styles.css` `@theme`):** Tailwind's text scale is redefined one step up, so every `text-*` utility follows: `text-xs` 13px, `text-sm` 15px, `text-base` 17px, `text-lg` 19px, `text-xl` 21px, `text-2xl` 26px, `text-3xl` 32px. `body` is 15px.
- **Scale & readability floors:**
  - Page / topbar title, section headings (sentence case, never uppercase-tracked labels): `15–17px` / `600` (`letter-spacing: -0.01em` on titles)
  - Inline wallet balance / KPI figure: `17–19px` / `600–700` (`tabular-nums`)
  - Home portfolio figures (Cash lead currency, Gold value): `28px` phone / `32px` from tablet / `600` (`letter-spacing: -0.025em`)
  - Dialog / Drawer title: `17px` / `600`
  - Primary body, descriptions, form inputs: `15px` desktop (`17px` on `<input>` below `768px` so iOS Safari never auto-zooms on focus) / `400–500`
  - Table cells: `14.5px` (`tabular-nums` on Date, Debit, Credit, Balance)
  - Table headers, buttons, filter pills, sidebar items: `14px` / `500–600`
  - Badges, tag chips, bottom-nav labels, captions, chart axis labels: `13px` / `500–600` (**hard floor — nothing below `13px`** in the app; the landing and privacy pages keep their own tuned scale)

---

## Compact Density, Radii & Elevation

- **Radii (`--radius: 0.375rem` / `6px` base):**
  - Buttons, inputs, selects, toggle items, tag/transfer badges: `6px` (`rounded-md`)
  - Cards, DataTables, Dialogs, Popovers, DropdownMenus: `8px` (`rounded-lg`)
  - Mobile bottom Drawer top corners: `12px` (`rounded-t-xl`)
- **Control heights:**
  - Desktop & Tablet (`>= 768px`): default buttons, inputs, selects, and filter pills are `36px` (`h-9`, `px-3`–`px-3.5`, `text-[14px]`); `sm` buttons and toggles `32px` (`h-8`); header icon buttons `32px` with `18px` icons.
  - Phone (`< 768px`): inputs and selects `40px` (`h-10`); list rows, bottom nav and drawer actions keep `>= 44px` touch height.
- **Workspace padding:**
  - Topbar: `52px` (`h-[calc(3.25rem+var(--sa-top))]`), `px-3 md:px-4`, `border-b border-border bg-card`. On phones the Settings gear shows only on screens without their own actions (Settings is also in Home's menu).
  - Main content container: `p-3 md:p-4`, `gap-3` between toolbar, summary cards, and tables. No `max-w-[760px]` cap on data screens; long-form text (`Settings` sections, `Privacy`) constrains its own form/prose width (`max-w-2xl`).
- **Elevation:**
  - In-flow cards and tables: `bg-card border border-border` with **no box-shadow** (or `shadow-2xs` at most on floating overlays).
  - Floating overlays (`Popover`, `DropdownMenu`, `Dialog`, `Drawer`, `Sonner` toast): `border border-border bg-popover shadow-lg`.

---

## Three-Tier Responsive Layout

| Tier | Viewport | Navigation Chrome | Content & Overlays |
|---|---|---|---|
| **Phone** | `< 768px` (`< md`) | Fixed `60px + env(safe-area-inset-bottom)` 5-item `BottomNav` (`22px` icons, `13px` labels, `border-t border-border bg-card`). **No floating `+` FAB.** | `pb-[calc(64px+var(--sa-bottom))]`. Wallet ledger renders stacked compact rows (signed amount over running balance). Add/Edit Entry & Filters open in a bottom `Drawer`. |
| **Tablet** | `768px – 1023px` (`md` to `< lg`) | Sticky `64px` left icon-rail (`border-r border-border bg-sidebar`) with tooltips for the 5 destinations, active wallet switcher in topbar, and sync status icon at bottom. | Full-width workspace (`1fr`). Wallet ledger renders the 7-column accounting `Table`. Add/Edit Entry opens in a centered `Dialog` (`max-w-[440px]`). |
| **Desktop** | `>= 1024px` (`>= lg`) | Sticky collapsible `232px` `Sidebar` (collapses to `60px` icon rail via topbar toggle, persisted per device): brand, 5 destinations, **`Active wallets`** list with live balances (1-click switching) + `+ New wallet`, and `SyncIndicator` footer. | Full-width uncapped workspace (`minmax(0, 1fr)`). `Home` hub (portfolio halves side by side, one-row menu, `3–4` wallet columns, recent entries table), full-width 7-column accounting `Table` on `/wallets/$walletId`, 5-column cross-wallet `Table` on `/history`. Add/Edit Entry opens in a centered `Dialog`. |

---

## Core Feature Component Specs

### 1. Wallet-Scoped Add / Edit Entry (`Dialog` & `Drawer`)
- **Entry rule:** Entries can only be added when a non-archived wallet is selected (`/wallets/$walletId`, or via a `WalletCard`'s quick `+` action on Home which navigates to `/wallets/$walletId?add=expense`). Global `+` buttons and standalone `/entries/new` & `/entries/$entryId` calculator pages are retired (legacy URLs redirect cleanly).
- **Archived wallet guardrail:** When `wallet.archived` is `true`, `+ Add entry` is hidden/disabled and an `Archived` badge + `Unarchive` button is shown; existing entries remain viewable and editable.
- **Form anatomy (`FieldGroup` + `Field`):**
  1. Header: `DialogTitle` / `DrawerTitle` ("Add entry to Pribadi" / "Edit entry") + locked wallet `Badge` (`Pribadi · IDR`).
  2. Kind switch: `ToggleGroup` (`Expense` | `Income` | `Transfer` when adding; `Expense` | `Income` when editing a non-transfer entry; hidden when editing a transfer pair).
  3. Transfer wallets (shown only when `Transfer`): `From` locked to current wallet (or editable pair in transfer edit), `To` `Select` offering active same-currency wallets (empty state links to create another wallet in that currency).
  4. Amount: `InputGroup` with `InputGroupAddon` currency code/symbol (`IDR` / `USD`) + `InputGroupInput` (`inputMode="decimal"`, `tabular-nums`, no in-app keypad).
  5. Description: `Input` (required, `maxLength={200}`, counter past `180`).
  6. Tags: compact chip input with autocomplete popover from `useTags()`.
  7. Occurred at: compact "Now" default toggle expanding `datetime-local` input (always shown in edit mode).
  8. Footer: `Delete` destructive button on left (edit mode only, triggers immediate delete + `Sonner` Undo toast), `Cancel` outline button, and mustard `Save` primary button (`bg-primary text-primary-foreground`).

### 2. Wallet Accounting-Book Ledger (`/wallets/$walletId`)
- **44px Wallet Topbar:** Sidebar toggle, wallet switcher/title, currency `Badge`, inline live balance (`text-expense` + triangle warning icon + "Below zero" badge if `< 0`), `Edit`, `Archive`/`Unarchive`, `Delete` (enabled only when wallet has 0 entries), and mustard `+ Add entry`.
- **Filter Toolbar (URL-backed):**
  - Desktop/Tablet: inline row with debounced `Search` input (`h-8 w-48 lg:w-60`), Date Range preset `ToggleGroup` / `Popover` (`This month`, `Last month`, `Last 30 days`, custom `from`–`to` date inputs), `Type` filter (`All`, `Income`, `Expense`, `Transfer`), `Tags` multi-select `Popover`, `Sort` button (`Newest first` / `Oldest first`), and `Reset`.
  - Phone: compact search + active date/filter trigger button opening a bottom filter `Drawer`, plus removable active filter chips.
- **Accounting `Table` (`>= 768px`):**
  - Columns: `Date` (local short date + 24h time, sortable), `Description`, `Tags` (outline `Badge`s), `Transfer` (`⇄ To/From <Wallet>` badge on `--transfer-muted`, or `—`), `Debit` (right-aligned `--income` when `kind === 'income'`, else `—`), `Credit` (right-aligned `--expense` when `kind === 'expense'`, else `—`), `Balance` (right-aligned semibold historical wallet balance, negative in `--expense`).
  - **Brought-forward balance row:** Shown when a `from` date filter hides older entries **and** no subset filter (`type`, `tags`, `q`) is active. Appears at the chronological boundary (bottom of table when sorted newest-first; top of table when sorted oldest-first) displaying `from` date, `"Brought-forward balance"` + `"Prior to <date>"`, `—` Debit, `—` Credit, and the exact cumulative balance prior to `from`.
  - **Subset filter balance rule:** Whenever `type`, `tags`, or `q` hides intermediate entries, per-row `Balance` cells render `—`, the Brought-forward row is hidden, and a subtle one-line notice explains that running balance is hidden while subset filters are active.
  - **Period Summary footer:** Pinned at the bottom of the card (`bg-muted/50 border-t border-border`) showing entry count, `Brought-forward` (when active), `Total debit` (`--income`), `Total credit` (`--expense`), and `Closing balance` (or `Filtered net` when subset-filtered).
- **Phone Stacked Ledger (`< 768px`):**
  - Compact 3-cell summary strip (`Total debit | Total credit | Closing balance`), optional subset-filter note, then `divide-y border-border` compact rows (`py-2.5 px-3`): left side shows `description` (`14px` medium) over `date/time` + `⇄ transfer` + `tag` badges (`12px`); right side shows signed amount (`+` `--income` / `−` `--expense`) over running balance (`12px` `--muted-foreground`, or `—` when subset-filtered), plus the Brought-forward boundary row when date-filtered.

### 3. Home: the portfolio hub (`/`)
- **Portfolio summary first.** One bordered card split in two halves (stacked on phones, side by side from tablets), each a link: **Cash** (`/wallets`) shows one total per currency across active wallets, IDR leading at the large figure size and other currencies below with the "never converted" note; **Gold** (`/gold`) shows the buyback value of active holdings, total weight, and a profit/loss badge plus signed amount. Cash and gold stay separate figures: they are never added together. Privacy mode masks every personal figure and hides the profit/loss badge. With no gold, the Gold half invites tracking instead of showing zero.
- **Menu.** A card of six shortcuts to what has no tab of its own (`48px` muted icon squares, `22px` lucide icons at stroke `1.75`, `13px` labels; actions that open a form carry a small `+` badge): New wallet (`WalletForm`), Add gold (`AddGoldHoldingOverlay`), Gold prices (`/gold?prices=antam`, the price list), Tags, Backup (`/settings#backup`), Settings. Wallets, Gold, History and Summary are not repeated: they sit in the navigation and in the portfolio card. Three across on phones, one row from tablets.
- **Wallets.** One markup: divided rows inside one card on phones (name and currency left, balance right, `36px` quick `+` with a `44px` hit area), flat cards in a `2/3/4`-column grid from tablets.
- **Recent entries.** The five latest entries across active wallets; stacked rows below `1024px` (this year's dates leave the year out so a row stays two lines), the cross-wallet table on desktop.
- **Touch targets.** Controls drawn smaller than `44px` on phones (header icon buttons, Sync now, the quick `+`, chart toggles) take the `touch-hit` utility (`src/styles.css`), which extends the hit area to `44×44px` below `768px` without changing the drawn size.

### 4. Gold history chart (`/gold`, below the portfolio card)
- **Data.** Treasury's own public price snapshots (`GET /api/gold-prices/history`): every snapshot from the last 35 days, then the last snapshot of each WIB day. The response is cached per device for offline drawing. Nothing is backfilled from other sources; while fewer than two points exist the card says when history starts and when prices are recorded.
- **Views (URL-backed: `chart`, `range`, `brand`).** *My gold*: the holdings' buyback value at each snapshot (2px `--foreground` line) against what they cost (1.5px dashed `--muted-foreground` reference line); holdings count from the snapshot after their purchase, or from the first snapshot when bought earlier. *Price per gram*: a brand's buyback (ink) and buy (muted) price with the spread shaded at 5% ink. Ranges `1W / 1M / 3M / 1Y / All`, default `3M`.
- **States.** Fewer than two snapshots in total: the card says when history starts and when prices are recorded, and the range control is hidden. History exists but the range holds fewer than two: the card asks for a longer range.
- **Anatomy.** Controls in one row above the card; a readout (value, profit or change since the range start, date, and line-key legend) that follows the crosshair; solid `1px` `--border` gridlines at round values with compact labels in a right gutter; x labels evenly spaced in time. Pointer and arrow keys move a crosshair that snaps to the nearest snapshot (the focusable plot is a named group with an arrow-key hint, and the readout is a polite live region only while it has focus); a visually hidden table carries every point.
- **Privacy.** *My gold* masks the readout and axis labels but keeps the line's shape; *Price per gram* is public data and stays visible.

### 5. Sync now
- The compact `SyncIndicator` always offers **Sync now** with the lucide `CloudSync` glyph (refresh arrows stay for retrying and for gold prices): the status line plus a `32px` icon button, or, while Drive is not connected (the token expired), the mustard `Sync now` button, which opens Google's popup to connect and then syncs in the same tap. Phone headers that already carry a mustard action (Add entry, Add gold) show an outlined `CloudSync` icon button with a mustard dot instead, so the screen keeps one mustard commit. The app still never opens the popup without a tap (ADR-0001).
