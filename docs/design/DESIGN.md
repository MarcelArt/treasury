# Treasury design system (v2 — Compact `shadcn/ui`)

Direction **A · Linear Compact**, approved on 2026-12-17 ([v2/direction-approved.md](v2/direction-approved.md)), superseding the v1 skeuomorphic "A · Rechner" surface system ([direction-approved.md](direction-approved.md)) while keeping Treasury's functional warm-stone / charcoal + mustard / sage / terracotta OKLCH colour palette. Plan steps 17–22 implement this specification. On 2026-12-19 the scale moved one step up (type, controls and navigation chrome, without extra padding), and Gold gained its history chart. On 2026-12-30 the app's chrome became one charcoal band and Home took a mobile-banking layout; the direction is recorded in [the Home and app shell brief](../../.impeccable/surfaces/src-features-home-homescreen-tsx.md).

**Core principles:**
- **Treasury's own app mark, unfolded.** The mark is a charcoal body with a readout and one mustard key. The shell is the same: a charcoal band with readout cards and one mustard key, Sync.
- **Flat, compact `shadcn/ui` construction.** Zero 3D raised keys (the Sync key rises through the bottom bar's edge, but is itself flat), zero convex gradients, zero recessed LCD readout windows, and zero heavy drop shadows. Hierarchy comes from crisp `1px` borders, subtle warm surface steps (`--background` vs `--card` vs `--muted`), the charcoal band against the page, and tabular typography.
- **Colour marks function only.** Warm-stone (light) and warm-charcoal (dark) neutrals carry the page and its cards, and the charcoal band carries all chrome in both themes. Mustard (`--primary`) is spent on three things: the Sync key (and `Sync now` elsewhere while Drive is not connected), commit actions (`+ Add entry`, `Save`, `Create wallet`), and Home's gold card. Menu tiles, badges, selected segments and active-tab marks use neutral ink. Sage (`--income`) marks Debit / Income amounts, and terracotta (`--expense`) marks Credit / Expense amounts and negative-balance warnings.
- **Never colour alone.** Income and expense also carry a sign or a written label: `AmountText` draws the `+` or `−`, and a balance below zero adds a warning icon and "Below zero".
- **Rows above the fold.** One `52px` top bar, which on phones also holds the screen's title and actions. From tablets up a `48px` title row follows it (holding inline wallet balance and actions on wallet pages). Then a compact `16px`-padded workspace, so the accounting table begins within ~`164px` of the top of the viewport on desktop. Phone wallet pages put the balance on a band strip below the bar first.
- **Bigger type, same density.** Text and controls sit one step above Tailwind's defaults; padding and gaps stay compact. Growing the UI never means adding whitespace.

**Reference prototype:**
- [v2/directions/a/index.html](v2/directions/a/index.html) (`screenshot.png`, `screenshot-dark.png`)
- Shared accounting data & device shells: [v2/shared/treasury-v2-sample.js](v2/shared/treasury-v2-sample.js)

---

## Tokens

Theme state lives on `<html data-theme="light|dark">`, set before first paint by `THEME_BOOT_SCRIPT` and maintained by `applyTheme()` (`src/lib/settings/theme.ts`). Tailwind v4 `@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));` drives `dark:` utilities, while CSS variables switch directly under `[data-theme=dark]`.

All text/surface pairings below are audited at **`4.72:1` to `17.89:1`** WCAG 2.1 contrast in both themes, on the band's fills as well as the page's.

**Palettes.** The values below are the **Default** palette. Settings › Palette also offers 24 preset palettes (Catppuccin, Rosé Pine, Tokyo Night, Gruvbox, Everforest, Kanagawa, Solarized, Dracula, One, GitHub, Ayu, Night Owl, Nightfox, Duskfox, Monokai Pro, Material, Flexoki, Iceberg, Vitesse, Tomorrow, Selenized, Melange, PaperColor, Modus), each with a light and a dark variant that follows the System / Light / Dark setting, and a **Custom** palette the person edits. A palette is eight base colours per mode (`src/lib/theme/palettes.ts`): background, surface, text, secondary text, border, accent (`--primary`), income and expense. `deriveTokens()` (`src/lib/theme/tokens.ts`) builds every variable in this table from them, nudging text colours (hue kept) until each reaches 4.5:1 on the fills it sits on; the folio and the band always come from the palette's dark colours. The band is the dark background with 7% of the accent mixed in (`bandColor()`), darkened further in the dark theme so it sits below the page, and its text reaches at least 4.8:1 on every band fill. A non-default palette is a `<style id="treasury-palette">` scoped to `<html data-palette="<id>">`, cached in localStorage so the boot script applies it before first paint. Presets keep a non-green, non-red accent so commit actions never read as income or expense.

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
| Band (all chrome) | `--band` | `oklch(0.253 0.006 60)` | `oklch(0.145 0.006 70)` |
| Text on the band | `--band-foreground` | `oklch(0.96 0.008 85)` | `oklch(0.95 0.008 85)` |
| Muted text on the band | `--band-muted` | `oklch(0.79 0.012 80)` | `oklch(0.74 0.012 80)` |
| Income ink on the band | `--band-income` | `oklch(0.79 0.09 152)` | `oklch(0.79 0.09 152)` |
| Expense ink on the band | `--band-expense` | `oklch(0.77 0.11 36)` | `oklch(0.77 0.11 36)` |
| **Debit / Income ink (Sage)** | `--income` | `oklch(0.41 0.095 150)` | `oklch(0.79 0.09 152)` |
| **Credit / Expense ink (Terracotta)** | `--expense` | `oklch(0.44 0.14 32)` | `oklch(0.77 0.11 36)` |
| Subtle transfer badge fill | `--transfer-muted` | `oklch(0.940 0.022 86)` | `oklch(0.265 0.024 86)` |
| Subtle negative warning fill | `--expense-muted` | `oklch(0.940 0.025 32)` | `oklch(0.255 0.032 32)` |

**Surface scopes (`src/styles.css`).** An element with `data-surface` remaps the tokens above for everything inside it, so shared components need no variant of their own.
- `data-surface="band"`: headers, the side rail, the bottom bar, the phone wallet balance strip, and the profit/loss badge on Home's gold card. `--background`, `--foreground`, `--muted-foreground`, `--income` and `--expense` become the band tokens. The fills are the band mixed toward its text: `--card` 6%, `--muted` and `--secondary` 9%, `--accent` 12%, `--border` 17%, `--input` 22%. Keep them in step with `bandFills()` in `src/lib/theme/tokens.ts`, which the palettes' contrast is corrected against.
- `data-surface="accent"`: Home's gold card only. The background is `--primary` and all text is `--primary-foreground`: one ink, no grey, no income or expense colour.

**Browser theme-color meta (`src/lib/settings/theme.ts` & `public/manifest.webmanifest`):**
The colour is the band, so the browser's toolbar continues the app's header.
- Light: `#25221f` (`oklch(0.253 0.006 60)`)
- Dark: `#0c0a08` (`oklch(0.145 0.006 70)`)
- Other palettes use their own light or dark band (the manifest keeps Default's light one). The manifest's splash `background_color` stays the page background, `#efede9`.

---

## Typography

- **Typeface:** **Geist** (`@fontsource-variable/geist`, OFL-1.1), self-hosted in `public/fonts/geist-latin-wght-normal.woff2` and `public/fonts/geist-latin-ext-wght-normal.woff2` so Workbox (`scripts/build-sw.mjs`) precaches fonts for full offline use.
- **Family stack:** `"Geist", system-ui, -apple-system, "Segoe UI", sans-serif`.
- **Tabular numerals:** `font-variant-numeric: tabular-nums` on `body` so every amount, Debit/Credit/Balance column, timestamp, and badge count aligns vertically (Geist's `tnum` keeps commas and periods narrow).
- **Type tokens (`src/styles.css` `@theme`):** Tailwind's text scale is redefined one step up, so every `text-*` utility follows: `text-xs` 13px, `text-sm` 15px, `text-base` 17px, `text-lg` 19px, `text-xl` 21px, `text-2xl` 26px, `text-3xl` 32px. `body` is 15px.
- **Scale & readability floors:**
  - Page title, section headings (sentence case, never uppercase-tracked labels): `15–17px` / `600` (`letter-spacing: -0.01em` on titles)
  - Inline wallet balance / KPI figure: `17–19px` / `600–700` (`tabular-nums`)
  - Home balance-card figures (lead currency, gold value): `28px` / `600` (`letter-spacing: -0.025em`), stepping down to `20px` at the smallest only when the card is too narrow for a long amount
  - App name in the topbar: `21px` / `700` (`letter-spacing: -0.02em`)
  - Phone wallet balance on the band: `26px` / `600` (`letter-spacing: -0.02em`)
  - Dialog / Drawer title: `17px` / `600`
  - Primary body, descriptions, form inputs: `15px` desktop (`17px` on `<input>` below `768px` so iOS Safari never auto-zooms on focus) / `400–500`
  - Table cells: `14.5px` (`tabular-nums` on Date, Debit, Credit, Balance)
  - Table headers, buttons, filter pills, sidebar items: `14px` / `500–600`
  - Badges, tag chips, bottom-nav labels, captions, chart axis labels: `13px` / `500–600` (**hard floor — nothing below `13px`** in the app; the landing and privacy pages keep their own tuned scale). The one exception is the bottom bar's tab labels, which are `12px` on screens narrower than `350px` so "Pengaturan" fits.

---

## Compact Density, Radii & Elevation

- **Radii (`--radius: 0.625rem` / `10px` base):**
  - Small details: `7px` (`rounded-sm`)
  - Buttons, inputs, selects, toggle groups, tag/transfer badges: `10px` (`rounded-md`)
  - Cards, DataTables, Dialogs, Popovers, DropdownMenus, menu tiles: `16px` (`rounded-lg`)
  - Mobile bottom Drawer top corners: `24px` (`rounded-t-xl`), the same as Home's sheet over the band (`rounded-t-3xl`)
  - The Sync key, the wallet card's quick `+` and count or `+` badges: round
  - The app mark: `14/64` of its size, matching the drawing
- **Control heights:**
  - Desktop & Tablet (`>= 768px`): default buttons, inputs, selects, and filter pills are `36px` (`h-9`, `px-3`–`px-3.5`, `text-[14px]`); `sm` buttons and toggles `32px` (`h-8`); title-row and card icon buttons `32px` with `18px` icons, topbar icon buttons `36px` with `21px` icons at stroke `1.8`.
  - Phone (`< 768px`): inputs and selects `40px` (`h-10`); list rows, bottom nav and drawer actions keep `>= 44px` touch height. Home's month and currency selects and its toggles are `44px`.
  - `ToggleGroup` (outline): the selected segment is filled with the text ink (`bg-foreground text-background`), never mustard.
- **Workspace padding:**
  - Topbar (`TopBar`, drawn once by the shell): `52px` (`h-[calc(3.25rem+var(--sa-top))]`), `px-4`, on the band with no bottom border, always in view: the app's name (with the mark on phones; the side rail shows the mark from tablets up, and the name too while expanded), then the privacy toggle and Sign out. On phones a screen's `ScreenHeader` takes the place of the mark and name, so only Home shows them. Settings and syncing are in the bottom bar and the side rail.
  - Title and actions (`ScreenHeader`): on phones inside the topbar, left of the privacy toggle, at `19px`, with no row of their own; below `350px` New wallet and Add gold show only their icon. From tablets up, a `48px` row below the topbar on the same band: one with actions stays in view under the topbar, one without scrolls away with the page. Screens with no tab in the bottom bar (Gold, Wallets, Tags and wallet pages) start with a back chevron. Home has no title row: its balance cards follow the topbar directly.
  - Main content container: `p-4` on every tier, `gap-3` between toolbar, summary cards, and tables (`gap-4` on Gold, and on Summary from tablets). Home's sections sit `24px` apart, `28px` from tablets. No `max-w-[760px]` cap on data screens; long-form text (`Settings` sections, `Privacy`) constrains its own form/prose width (`max-w-2xl`).
- **Sideways rows (`scroll-row`):** the balance cards on phones and the wallet strip scroll sideways with snap points. Touch screens show the next item's edge instead of a scrollbar; a mouse gets a thin one.
- **Elevation:**
  - Depth is tonal: the band is the lowest layer, and Home's page sheet overlaps it by `24px` with rounded top corners. Balance cards on the band have no border.
  - In-flow cards and tables: `bg-card border border-border` with **no box-shadow** (or `shadow-2xs` at most on floating overlays).
  - The phone's floating Add entry button: a soft offset shadow, since it sits over page content.
  - Floating overlays (`Popover`, `DropdownMenu`, `Dialog`, `Drawer`, `Sonner` toast): `border border-border bg-popover shadow-lg`.

---

## Three-Tier Responsive Layout

| Tier | Viewport | Navigation Chrome | Content & Overlays |
|---|---|---|---|
| **Phone** | `< 768px` (`< md`) | Fixed `60px + env(safe-area-inset-bottom)` `BottomNav` on the band: Home, Summary, the raised mustard Sync key, History, Settings (`22px` icons, `13px` labels; the active tab has a `28×3px` ink mark on the bar's top edge). Wallets and Gold are reached from Home. **No global `+`:** the only floating button is a wallet page's Add entry. | `pb-[calc(92px+var(--sa-bottom))]`, clear of the raised Sync key. Wallet ledger renders stacked compact rows (signed amount over running balance). Add/Edit Entry & Filters open in a bottom `Drawer`. |
| **Tablet** | `768px – 1023px` (`md` to `< lg`) | Sticky `64px` left icon-rail on the band, continuous with the header, with tooltips for the 6 destinations (Home, Wallets, Gold, Summary, History, Settings), wallet monograms, active wallet switcher in the title row, and sync status icon at bottom. | Full-width workspace (`1fr`). Wallet ledger renders the 7-column accounting `Table`. Add/Edit Entry opens in a centered `Dialog` (`max-w-[440px]`). |
| **Desktop** | `>= 1024px` (`>= lg`) | Sticky collapsible `232px` `Sidebar` (collapses to `60px` icon rail via topbar toggle, persisted per device): brand, 6 destinations, **`Active wallets`** list with live balances (1-click switching) + `+ New wallet`, and `SyncIndicator` footer. | Full-width uncapped workspace (`minmax(0, 1fr)`). `Home` (balance cards side by side, one-row menu, wallet strip, and from `1280px` the cashflow ring beside the gold price table), full-width 7-column accounting `Table` on `/wallets/$walletId`, 5-column cross-wallet `Table` on `/history`. Add/Edit Entry opens in a centered `Dialog`. |

---

## Core Feature Component Specs

### 1. Wallet-Scoped Add / Edit Entry (`Dialog` & `Drawer`)
- **Entry rule:** Entries can only be added when a non-archived wallet is selected (`/wallets/$walletId`, or via a wallet card's quick `+` action on Home which navigates to `/wallets/$walletId?add=expense`). Global `+` buttons and standalone `/entries/new` & `/entries/$entryId` calculator pages are retired (legacy URLs redirect cleanly).
- **Archived wallet guardrail:** When `wallet.archived` is `true`, `+ Add entry` is hidden/disabled and an `Archived` badge + `Unarchive` button is shown; existing entries remain viewable and editable.
- **Form anatomy (`FieldGroup` + `Field`):**
  1. Header: `DialogTitle` / `DrawerTitle` ("Add entry to Pribadi" / "Edit entry") + locked wallet `Badge` (`Pribadi · IDR`).
  2. Kind switch: `ToggleGroup` (`Expense` | `Income` | `Transfer` | `Adjust` when adding; `Expense` | `Income` when editing a non-transfer entry; hidden when editing a transfer pair). Each segment is `56px` high with a `20px` lucide icon (stroke `1.9`) above a `13px` label (`12px` below `350px`, like the bottom bar): `ArrowUpRight` for money out, `ArrowDownLeft` for money in, `ArrowLeftRight` for a transfer (as everywhere else), `Scale` for an adjustment. Icons take the label's ink, not the income or expense colours.
  3. Transfer wallets (shown only when `Transfer`): `From` locked to current wallet (or editable pair in transfer edit), `To` `Select` offering active same-currency wallets (empty state links to create another wallet in that currency).
  4. Amount: `InputGroup` with `InputGroupAddon` currency code/symbol (`IDR` / `USD`) + `InputGroupInput` (`inputMode="decimal"`, `tabular-nums`, no in-app keypad).
  5. Description: `Input` (required, `maxLength={200}`, counter past `180`).
  6. Tags: compact chip input with autocomplete popover from `useTags()`.
  7. Occurred at: compact "Now" default toggle expanding `datetime-local` input (always shown in edit mode).
  8. Footer: `Delete` destructive button on left (edit mode only, triggers immediate delete + `Sonner` Undo toast), `Cancel` outline button, and mustard `Save` primary button (`bg-primary text-primary-foreground`).

### 2. Wallet Accounting-Book Ledger (`/wallets/$walletId`)
- **Wallet title row (tablet and desktop):** Wallet switcher (tablet) and title, currency `Badge`, inline live balance (`text-expense` + triangle warning icon + "Below zero" badge if `< 0`), `Edit`, `Archive`/`Unarchive`, `Delete` (enabled only when wallet has 0 entries), and mustard `+ Add entry`.
- **Floating Add entry (phone):** a `56px` mustard square with `16px` corners and a `26px` plus, `16px` from the right edge and `16px` above the bottom bar; its label is for assistive technology only. Square, so it never reads as the round Sync key. Hidden on archived wallets. The page keeps enough space at its end for the last row to scroll clear of it.
- **Phone wallet header:** The topbar holds the back chevron, wallet switcher and title. Below it a strip on the same band shows the balance at `26px`, with the below-zero and Archived badges, then `Edit`, `Archive` and `Delete`. The strip scrolls away with the page.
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

### 3. Home (`/`)
From top to bottom: balance cards on the band, then on a sheet over it the main menu, wallets, financial notes and gold prices. A section starts with a `17px` heading and at most one quiet action at its right.
- **Balance cards.** **Active balance** shows one total per currency across active wallets, IDR leading at the large figure size and the others below it, never converted, and links to History. **Gold** is the one mustard surface: the buyback value of active holdings, total weight, and a profit/loss badge plus a labelled amount, linking to Gold. On phones they scroll sideways, each `36px` short of the padded width so the gold card's edge shows; from tablets they sit side by side. Cash and gold stay separate figures: they are never added together. Besides the topbar's privacy toggle, the balance card has its own, and so does the gold card on phones once there is gold. Privacy mode masks every personal figure and hides the profit/loss line. With no gold, the card invites tracking instead of showing zero.
- **Main menu.** The person's own shortcuts in their own order, stored per device (`src/lib/settings/home-menu.ts`): Wallets and Gold by default, plus Gold prices, New wallet, Add gold, Tags and Backup. Tiles are `56px` bordered cards with a `26px` lucide icon at stroke `1.7` and a `13px` label; shortcuts that open a form carry a small ink `+` badge. Four across on phones, one wrapping row from tablets. **Edit** opens a `Drawer` (phone) or `Dialog` with add, remove, and move up and down buttons; changes apply at once, and an empty menu is allowed.
- **Wallets.** One strip that scrolls sideways on every tier: bordered cards `184–280px` wide with name, currency, balance, and a round `36px` quick `+` (neutral, mustard on hover), ending in a dashed New wallet card.
- **Financial notes (the cashflow ring).** One month (this one or any of the 11 before it) of one currency across active wallets, transfers left out. A toggle redraws the ring as income against expense, expense by tag, or income by tag. The centre shows the net or total, and a tapped or hovered slice answers there with its own name, amount and share while the others fade to 30%. The list beside it carries every figure and the keyboard controls; the ring is hidden from assistive technology.
  - **Ring colours.** Income and expense use their inks. Tag slices are that ink mixed into the card at `100, 83, 68, 56, 44%`, largest first; up to five tag groups are drawn, and beyond that four plus a rest slice, `--muted-foreground` at `50%`. Tests hold every step above 1.8:1 against the card in every palette.
- **Gold prices.** One brand's buy and buyback prices for the common weights (0.5 to 25 g), an Antam/UBS toggle, when the prices were updated, and a refresh button. Public data, so privacy mode leaves it readable.
- **Touch targets.** Controls drawn smaller than `44px` on phones (header buttons, Sync now, the quick `+`, chart toggles) take the `touch-hit` utility (`src/styles.css`), which extends the hit area to `44×44px` below `768px` without changing the drawn size.

### 4. Gold history chart (`/gold`, below the portfolio card)
- **Data.** Treasury's own public price snapshots (`GET /api/gold-prices/history`): every snapshot from the last 35 days, then the last snapshot of each WIB day. The response is cached per device for offline drawing. Nothing is backfilled from other sources; while fewer than two points exist the card says when history starts and when prices are recorded.
- **Views (URL-backed: `chart`, `range`, `brand`).** *My gold*: the holdings' buyback value at each snapshot (2px `--foreground` line) against what they cost (1.5px dashed `--muted-foreground` reference line); holdings count from the snapshot after their purchase, or from the first snapshot when bought earlier. *Price per gram*: a brand's buyback (ink) and buy (muted) price with the spread shaded at 5% ink. Ranges `1W / 1M / 3M / 1Y / All`, default `3M`.
- **States.** Fewer than two snapshots in total: the card says when history starts and when prices are recorded, and the range control is hidden. History exists but the range holds fewer than two: the card asks for a longer range.
- **Anatomy.** Controls in one row above the card; a readout (value, profit or change since the range start, date, and line-key legend) that follows the crosshair; solid `1px` `--border` gridlines at round values with compact labels in a right gutter; x labels evenly spaced in time. Pointer and arrow keys move a crosshair that snaps to the nearest snapshot (the focusable plot is a named group with an arrow-key hint, and the readout is a polite live region only while it has focus); a visually hidden table carries every point.
- **Privacy.** *My gold* masks the readout and axis labels but keeps the line's shape; *Price per gram* is public data and stays visible.

### 5. Sync now
- **`SyncKey` (phones).** The bottom bar's middle key: a round `56px` mustard button with the lucide `CloudSync` glyph, raised `26px` above the bar and set off by a `5px` ring of the band. A dot marks work for it to do: ink for waiting changes or Drive not connected, terracotta for an error. Offline it turns neutral with a `CloudOff` glyph, and while syncing the glyph spins. A finished tap answers with a toast, since the bar has no room for a status line.
- **`SyncIndicator` (the side rail's footer).** It offers **Sync now**, unless offline or already syncing, with the `CloudSync` glyph (refresh arrows stay for syncing in progress, retrying and for gold prices): the status line plus a `32px` icon button, or, while Drive is not connected (the token expired), the mustard `Sync now` button.
- Either one, while Drive is not connected, opens Google's popup to connect and then syncs in the same tap. The app still never opens the popup without a tap (ADR-0001).
- **Toast.** One at a time (`src/features/feedback/Toaster.tsx`), on the popover surface with an optional outline action. It sits `96px` above the bottom safe area on phones, clear of the Sync key (`144px` on a wallet page, clear of the floating Add entry button), and in the bottom right corner from tablets.
