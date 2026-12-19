# Treasury: implementation plan

Treasury is a mobile-first, offline-capable cash-flow ledger and gold portfolio tracker:
- People sign in with Google and record income, expenses, transfers across several **wallets**, and their physical **gold holdings** (Antam and UBS).
- Their personal ledger (wallets, entries and gold holdings) is kept on the device first, then synced to a file in **their own Google Drive**.
- The host (a Nitro server in Docker behind a Cloudflare tunnel at `https://treasury.bangmarcel.art`) never sees personal ledger data or Google credentials; it connects to the VPS `postgres` container strictly to scrape and serve public **gold price snapshots**.

The plan came out of grilling sessions in chat; there is no separate spec file. The requirements agreed there are listed [below](#agreed-requirements) and carried into the steps.

- **Glossary:** [CONTEXT.md](../../CONTEXT.md) defines Wallet, Archived wallet, Entry, Income, Expense, Debit, Credit, Transfer, Amount, Balance, Brought-forward balance, Tag, Occurred at, Gold holding, Gold price snapshot, Buy price, Buyback price, Spread, Purchased at, Privacy mode, Ledger, Local copy, Drive copy, Sync and Backup. Use these words in code, UI copy and commits.
- **Design system:** [DESIGN.md](../design/DESIGN.md) specifies the v2 **Direction A · Linear Compact** `shadcn/ui` tokens, self-hosted Geist typography, three-tier responsive layout and accounting ledger rules ([v2/direction-approved.md](../design/v2/direction-approved.md)), superseding the v1 skeuomorphic Rechner surfaces.
- **Decisions:**
  - [ADR-0001](../adr/0001-browser-only-google-authorization.md): browser-only Google authorization with an hourly reconnect
  - [ADR-0002](../adr/0002-local-first-ledger-merged-into-one-drive-file.md): local-first ledger merged into one Drive file
  - [ADR-0003](../adr/0003-amounts-stored-as-hundredths.md): amounts stored as hundredths
  - [ADR-0004](../adr/0004-transfers-as-linked-entry-pairs.md): transfers as linked entry pairs
  - [ADR-0005](../adr/0005-nitro-with-client-only-rendering.md): Nitro with browser-only rendering, and the service worker built after Vite
  - [ADR-0006](../adr/0006-hybrid-storage-public-gold-prices-in-postgres.md): hybrid storage — public gold price snapshots in Postgres, personal gold holdings local-first in Drive
  - [ADR-0007](../adr/0007-in-process-nitro-gold-price-cronjob.md): in-process Nitro cronjob scraping `harga-emas.org` directly into Postgres

## Steps

Each step leaves the app working and verifiable once its prerequisites have landed. Steps 01 and 02 can run in parallel; after that the order below is the suggested build order.

| # | Step | Prerequisites | Observable result |
|---|---|---|---|
| 01 | [Design direction](01-design-direction.md) | none | The owner picks one of three huashu-design directions. Prototypes of every screen (phone + tablet, light + dark), `docs/design/DESIGN.md` tokens and the app icons exist. |
| 02 | [Test tooling and browser-only rendering](02-tooling-and-client-only-rendering.md) | none | `npm test` and `npm run typecheck` pass. The server HTML no longer contains route content (`defaultSsr: false`). |
| 03 | [App layout, language and theme](03-app-shell-i18n-theme.md) | 01, 02 | Bottom navigation on phones, side navigation on tablets. The English/Indonesian switch and the System/Light/Dark theme apply instantly and are saved per device. |
| 04 | [Money and ledger rules](04-ledger-domain-rules.md) | 02 | Tested pure functions: amounts parsed into and formatted from hundredths, balances, per-currency totals, monthly and tag summaries with the transfer exclusions, tag normalization. |
| 05 | [On-device storage](05-local-ledger-storage.md) | 04 | One Dexie database per account. The `LedgerRepo` enforces currency lock, empty-only wallet delete, transfer pairs, undoable tombstones, tag rename/merge/delete and dirty tracking. |
| 06 | [Google sign-in and setup guide](06-google-sign-in.md) | 03, 05 | A real Google account signs in at localhost, the app opens offline afterwards, sign-out can wipe local data, and `docs/setup/google-cloud.md` exists. |
| 07 | [Wallets and Home](07-wallets.md) | 06 | Create, rename, archive or delete wallets in any currency. Home shows a total per currency and each wallet's balance (negative in red). |
| 08 | [Entries](08-entries.md) | 07 | The **+** button records income and expenses with amount, required description, wallet, tags and time. Edit, delete and Undo work, and recent entries appear on Home. |
| 09 | [Transfers](09-transfers.md) | 08 | Transfers between same-currency wallets create a linked expense and income that are edited and deleted together. Rows are marked ⇄. |
| 10 | [History and filters](10-history-and-filters.md) | 09 | `/history` filters by wallet, type, tags, date range and text. Filters live in the URL, and tablets have a list/editor split. |
| 11 | [Monthly summary](11-monthly-summary.md) | 10 | `/summary` shows per-currency income, expense and net, the tag breakdown and a 6-month chart, for all wallets or one wallet. |
| 12 | [Tags screen](12-tags-screen.md) | 10 | Tags can be renamed, merged (with confirmation) or deleted across all entries. |
| 13 | [Drive sync](13-drive-sync.md) | 03, 05, 06, 08 | `.treasury/treasury-data.json` in Drive. Per-entry merge between devices, automatic and manual syncs, a Reconnect button, and sign-out syncs first. |
| 14 | [Backup export and import](14-backup-export-import.md) | 13 | JSON (complete) and CSV (entries) export. Merge or Replace import with row-level validation. |
| 15 | [Offline PWA](15-offline-pwa.md) | 06, 08 | Installable app that reopens offline on any route, with an "Update available" toast and a persistent-storage request. |
| 16 | [Deploy: Docker, tunnel, privacy, production](16-deploy-docker-tunnel.md) | 01–15 | Live at `https://treasury.bangmarcel.art` from Docker on the `internet` network, with a public `/privacy` page and the Google project in production. |
| 17 | [shadcn/ui foundation, Direction A tokens and self-hosted Geist](17-shadcn-foundation-and-tokens.md) | 01–16 | `components.json` and compact `src/components/ui/*` primitives exist; self-hosted Geist (`tabular-nums`) and Direction A warm-stone/charcoal + mustard/sage/terracotta OKLCH tokens flatten all v1 3D skeuomorphism. |
| 18 | [Three-tier responsive app shell and retiring global `+`](18-three-tier-app-shell.md) | 17 | Phone (`<768px`) compact bottom nav with no floating `+` FAB; Tablet (`768–1023px`) `56px` icon rail; Desktop (`>=1024px`) collapsible `212px` `Sidebar` listing active wallets for 1-click switching; `44px` topbar. |
| 19 | [Pure accounting-book wallet ledger engine and i18n](19-accounting-ledger-engine.md) | 04, 10 | Pure `computeWalletLedger` computes chronological running balances from zero, cashbook Debit/Credit columns, date-filtered Brought-forward balances, dashed (`null`) subset-filter balances and period totals; EN/ID accounting copy added. |
| 20 | [Wallet-scoped Add and Edit Entry overlays with decimal InputGroup](20-wallet-scoped-entry-overlays.md) | 17, 18, 19 | Add/Edit Entry and Transfer open in a compact `Dialog` (`>=768px`) or bottom `Drawer` (`<768px`) with `DecimalAmountInput` (`inputMode="decimal"`, no 3D keypad) and locked active-wallet scoping; legacy `/entries/*` routes redirect cleanly. |
| 21 | [Wallet accounting-book ledger screen and `/wallets` overview](21-wallet-accounting-ledger-screen.md) | 18, 19, 20 | Full-width `/wallets/$walletId` with `44px` inline-balance header, URL-backed date-range + search/type/tag filters on all viewports, 7-column accounting `Table` (`>=768px`), stacked running-balance rows (`<768px`), Brought-forward row and Period Summary footer. |
| 22 | [Desktop scaling for Home, History, Summary, Tags, Settings and final cleanup](22-desktop-screens-and-skeuomorph-cleanup.md) | 17, 18, 20, 21 | Multi-column Desktop `Home` with per-wallet quick `+` shortcut, 5-column cross-wallet `/history` `Table`, compact `shadcn/ui` migration across `Summary`/`Tags`/`Settings`/`Sign in`/`Privacy`, and complete removal of legacy skeuomorphic CSS and Hanken Grotesk files. |
| 23 | [Postgres + Drizzle setup, `harga-emas.org` scraper, Nitro cronjob and API](23-gold-price-server-cron-and-db.md) | 02, 16 | Drizzle schema + startup auto-migrations, in-process Nitro cron scraping Antam/UBS at 09/12/17 WIB (with cold-start seed and retries), `GET /api/gold-prices/latest`, optional `POST /api/gold-prices/refresh`, `compose.dev.yaml` and updated `compose.yaml`/`Dockerfile`. |
| 24 | [Gold domain rules, valuation engine, v2 ledger schemas and EN/ID i18n](24-gold-domain-valuation-and-i18n.md) | 03, 04, 19 | Pure `GoldHolding` types, Zod schemas (no future `purchasedAt`), buyback valuation (exact denomination + 1g extrapolation) and spread math, `LedgerDocument` v2 with v1 upgrade on read, and EN/ID copy for Gold and Privacy mode. |
| 25 | [Local Dexie storage, optional wallet-link lifecycle, Drive sync, JSON backup and offline price cache](25-gold-storage-sync-backup-and-price-cache.md) | 05, 13, 14, 23, 24 | Dexie v2 `goldHoldings` table, atomic `LedgerRepo` CRUD + IDR wallet-link lifecycle + Undo, Drive sync & JSON backup v2 (CSV preserves gold holdings), `AppServices.goldPrices`, and device-local offline price cache. |
| 26 | [Global Privacy mode across Wallets, Home, History, Summary and Gold](26-global-privacy-mode.md) | 03, 18, 21, 22, 24 | Per-device `privacyMode` setting with global eye toggle in `ScreenHeader`, masking monetary amounts, balances, totals, chart readouts and negative-balance cues while keeping `allowPrivacy={false}` public market rates visible. |
| 27 | [Shell navigation update, `/gold` portfolio and price table screens, and Home summary card](27-shell-nav-gold-screen-and-home-card.md) | 18, 22, 24, 25, 26 | `/gold` in Sidebar, Tablet rail and Phone 5-tab `BottomNav` (`Settings` moved to Phone `ScreenHeader` gear button); `/gold` summary, 1g price cards, full denomination Price Table, filterable holdings list, and compact Home card when holdings exist. |
| 28 | [Add/Edit Gold holding overlay with backdating, optional wallet linking and Undo delete](28-gold-holding-overlay-and-wallet-link.md) | 20, 21, 25, 27 | Responsive `Dialog`/`Drawer` for Add/Edit gold holding (brand, quick-pick + custom weight, `DecimalAmountInput`, backdatable `purchasedAt`, note, optional IDR wallet link), Undo delete restoring holding + linked entry, and gold badge in wallet ledger. |
| 29 | [Deployment docs, `.env.example` and VPS Postgres verification guide](29-deploy-postgres-and-verification.md) | 16, 23–28 | `.env.example` and `docs/setup/deploy.md` cover VPS `postgres` on the `internet` network, startup migrations, `/api/gold-prices/latest` and cron log checks, and troubleshooting. |

```
01 ─┐
    ├─ 03 ─┐
02 ─┤      ├─ 06 ─ 07 ─ 08 ─┬─ 09 ─ 10 ─┬─ 11
    └─ 04 ─ 05 ─┘           │           └─ 12
                            ├─ 13 ─ 14
                            └─ 15 ─────────────── 16 ──┬─ 17 ─ 18 ─┬─ 20 ─ 21 ─ 22 ─┐
                                                       ├─ 19 ──────┘                │
                                                       ├─ 23 ──────────────┬─ 25 ───┼─ 27 ─ 28 ─ 29
                                                       └─ 24 ──────┬───────┘        │
                                                                   └─ 26 ───────────┘
```

## Conventions for every step

- **Commands:**

  | Command | Runs |
  |---|---|
  | `npm test` | Vitest, once |
  | `npm run test:watch` | Vitest in watch mode |
  | `npm run typecheck` | `tsc --noEmit` |
  | `npm run dev` | http://localhost:3000 |
  | `npm run build` | `vite build && node scripts/build-sw.mjs` (the second part arrives in step 15) |

  Use npm only, and keep `package-lock.json` up to date.
- **Layout:**

  | Path | Holds |
  |---|---|
  | `src/lib/**` | pure logic and data access, no JSX except providers |
  | `src/features/<area>/**` | screens and components, with their tests next to them |
  | `src/routes/**` | thin TanStack file routes that render feature screens |
  | `src/test/**` | test helpers and fakes |

  Never put test files in `src/routes/`; the router would treat them as routes. Imports use the `#/` alias (for example `#/lib/ledger/types`).
- **Every user-visible string** goes in `src/lib/i18n/messages.en.ts` and `messages.id.ts` (step 03). The `Messages` type makes a missing Indonesian key a type error.
- **Google and Drive in tests** always go through `AppServices` (step 06) with `FakeAuthClient` and `FakeDrive`. Tests never touch the network.
- **Framework skills:** Read the vendored skill files in `node_modules/` (or load via `./node_modules/.bin/intent load`) before modifying framework integration points:
  - `node_modules/@tanstack/router-core/skills/router-core/{auth-and-guards,search-params,navigation}/SKILL.md`
  - `node_modules/@tanstack/react-table/skills/getting-started/SKILL.md` (note `@tanstack/react-table` is **v9**: `tableFeatures`, `createColumnHelper`, `useTable`, `<table.FlexRender>`)
  - `node_modules/@tanstack/start-client-core/skills/start-core/{deployment,execution-model}/SKILL.md`
- **Library docs:** Context7 needs authorizing via `/mcp` before an implementing agent can use it. The facts below were checked against primary sources on 2026-12-12.

## Agreed requirements

Each requirement is traced to the step that delivers it and to the acceptance check that proves it. "06 · DW3" means step 06, "Done when" item 3.

| # | Requirement (agreed in chat) | Step · check |
|---|---|---|
| R1 | Sign in with Google, browser-only, with no secret or refresh token on the host | 06 · DW1 |
| R2 | A guide for setting up Google login | 06 · DW5 |
| R3 | Several wallets per person (Personal, Catering, House rental…) | 07 · DW1 |
| R4 | Each wallet has its own currency (any ISO code, IDR default), locked after the first entry | 07 · DW1, DW2 |
| R5 | Amounts stored as integer × 100 and shown ÷ 100, with zero decimals hidden | 04 · DW1 |
| R6 | Wallets start at zero, balance = incomes − expenses, negative balances allowed | 04 · DW2; 07 · DW4 |
| R7 | Record income or expense with a required description | 08 · DW1 |
| R8 | Several custom tags per entry with autocomplete, plus a Tags screen to rename, merge or delete | 08 · DW1; 12 · DW1–3 |
| R9 | Occurred-at defaults to the input time and can be set by the person | 08 · DW2 |
| R10 | Entries can be edited and deleted, with Undo | 08 · DW4 |
| R11 | Wallets can be archived; only empty wallets can be deleted | 07 · DW1 |
| R12 | Transfer = expense in the source + income in the destination, linked, same currency only, edited and deleted together | 09 · DW1–3; 05 · DW4 |
| R13 | Transfers count in each wallet's totals but not in all-wallet totals or the tag breakdown | 04 · DW3; 11 · DW1, DW2 |
| R14 | Home shows one total per currency (no conversion) and wallet balances | 07 · DW3 |
| R15 | History filters: wallet, type, tags, date range, text | 10 · DW2, DW3 |
| R16 | Monthly summary: income, expense, net, tag breakdown, one chart | 11 · DW1–3 |
| R17 | The ledger is stored in the person's Drive as a visible file in the `.treasury` folder | 13 · DW1 |
| R18 | Data is written locally first (IndexedDB), then synced every 5 min while changes wait, on open, on reconnect, when the app goes to the background, and from a Sync now button | 05 · DW1; 13 · DW3 |
| R19 | Several devices merge entry by entry, the newest edit wins, and nothing else is lost | 13 · DW2 |
| R20 | After ~1 h a Reconnect Drive button appears; the app never opens a popup by itself | 13 · DW3, DW4 |
| R21 | A guide for setting up Drive storage | 06 · DW5; 13 · DW6 |
| R22 | Backup as CSV or JSON that can be re-imported (Merge or Replace); only the app's own CSV format | 14 · DW1–4 |
| R23 | UI designed with huashu-design (three directions, owner picks), mobile first, tablet layout | 01 · DW1–3; 03 · DW1; 07 · DW5; 10 · DW4 |
| R24 | Light/dark theme setting (System, Light, Dark) | 03 · DW3 |
| R25 | Language setting: English or Bahasa Indonesia, with formats following the language | 03 · DW2; 07 · DW5 |
| R26 | Settings are per device: not synced and not in backups | 03 · DW4 |
| R27 | Usable offline: an installable PWA | 15 · DW1–3 |
| R28 | Sign-out syncs first and removes local data by default (checkbox) | 06 · DW4; 13 · DW5 |
| R29 | Data is kept apart per Google account on a shared device | 06 · DW2 |
| R30 | Docker on the owner's VPS, Nitro kept, `internet` network, Cloudflare tunnel managed in the dashboard, image built on the VPS | 02 · DW3; 16 · DW1, DW2 |
| R31 | Google project published to production, with a `/privacy` page and a production guide | 16 · DW3, DW4 |
| R32 | Compact flat `shadcn/ui` redesign (`Direction A · Linear Compact`) retaining the warm-stone / charcoal + mustard / sage / terracotta OKLCH palette, removing all 3D skeuomorphic buttons/readouts and large padding | 17 · DW1–3; 22 · DW3, DW4 |
| R33 | Self-hosted `Geist` variable font with global `tabular-nums` for offline PWA support | 17 · DW2; 22 · DW5 |
| R34 | Three-tier responsive layout across Phone (`<768px` bottom nav), Tablet (`768–1023px` `56px` icon rail), and Desktop (`>=1024px` collapsible `Sidebar` with active wallets list + uncapped full-width workspace) | 17 · DW4; 18 · DW1, DW3, DW4; 21 · DW1; 22 · DW1, DW2 |
| R35 | Wallet-scoped entry creation: retire global `+` FAB, sidebar Add entry button, and wallet dropdown on Income/Expense; user selects an active wallet first (`/wallets/$walletId` or a `WalletCard`'s quick `+` shortcut) to add an entry | 18 · DW2; 20 · DW2; 21 · DW1; 22 · DW1 |
| R36 | Transfers lock `From` to the selected wallet in add mode (picking only same-currency active `To`), and editing a plain entry locks its wallet | 20 · DW2 |
| R37 | Archived wallets block adding new entries while keeping existing entries viewable and editable | 20 · DW3; 21 · DW1 |
| R38 | Replace the 3D calculator keypad with a standard compact decimal `InputGroup` (`inputMode="decimal"`), opening Add/Edit Entry in a `Dialog` (`>=768px`) or bottom `Drawer` (`<768px`) | 20 · DW1, DW4 |
| R39 | Accounting-book wallet ledger on Tablet and Desktop (`>=768px`) with `Date`, `Description`, `Tags`, `Transfer` (`⇄ To/From`), `Debit` (income), `Credit` (expense), and `Balance` columns, plus compact stacked running-balance rows on Phone (`<768px`) | 19 · DW1; 21 · DW2, DW3 |
| R40 | Deterministic chronological running balance from `0`, newest-first by default with sortable Date order, plus Period Summary (`Total debit`, `Total credit`, `Closing balance`) | 19 · DW1; 21 · DW2 |
| R41 | URL-backed Date Range filter (presets + custom `from`–`to`) and search/type/tag filters on `/wallets/$walletId` across Desktop, Tablet, and Phone | 19 · DW2; 21 · DW3, DW4 |
| R42 | Date-range filters display a **Brought-forward balance** boundary row when older entries exist; subset filters (`type`, `tags`, `q`) dash (`—`) per-row running balances and hide Brought-forward | 19 · DW1; 21 · DW4 |
| R43 | Keep global `/history` for cross-wallet search, rendered on Tablet/Desktop as a 5-column `Date \| Wallet \| Description \| Debit \| Credit` `Table` (without a cross-wallet `Balance` column) | 22 · DW2 |
| R44 | In-process Nitro cronjob scrapes `harga-emas.org` (Antam & UBS buy/buyback) at 09:00, 12:00 and 17:00 `Asia/Jakarta` (WIB), seeds on cold start if empty, retries transient errors without crashing, and appends snapshots directly to PostgreSQL via Drizzle ORM + `pg` with startup auto-migrations | 23 · DW1–DW3, DW5; 29 · DW2 |
| R45 | Public `GET /api/gold-prices/latest` endpoint and optional `GOLD_REFRESH_SECRET`-guarded `POST /api/gold-prices/refresh` connected to the VPS `postgres` container on the `internet` Docker network | 23 · DW4, DW5; 29 · DW1, DW2 |
| R46 | Personal **gold holdings** live local-first in Dexie (v2) and sync to Google Drive + JSON backup (`schemaVersion: 2`, reading `schemaVersion: 1` seamlessly), while latest gold prices cache locally per device for offline use | 24 · DW3; 25 · DW1, DW3, DW4 |
| R47 | IDR-only gold holdings for **Antam** and **UBS** (`buyPrice` stored as integer × 100 per ADR-0003), with standard denomination quick-picks + custom gram weights valued by exact denomination buyback first and `weightGrams × 1g buyback` extrapolation fallback | 24 · DW1, DW2; 28 · DW1 |
| R48 | Gold purchase input supports `brand`, `weightGrams`, `buyPrice`, `purchasedAt` (defaulting to current time, backdatable to past dates/times, disallowing future timestamps) and optional `note` | 24 · DW1; 25 · DW2; 28 · DW1 |
| R49 | Optional active IDR wallet link on gold holdings (standalone by default): creates a linked wallet expense, keeps edits synchronized, soft-deletes & restores with Undo together, shows a gold badge in the wallet ledger, and cleanly unlinks if the expense is deleted from the wallet | 25 · DW2; 28 · DW2, DW3 |
| R50 | Full `e_mas` UI parity on `/gold` adapted to Direction A `shadcn/ui` & EN/ID i18n: Portfolio Summary (Current Value, Invested, Profit/Loss Rp & %, Total Weight, Holdings count), Today's 1g Antam & UBS cards, full denomination Price Table (Buy, Buyback, Spread %), filterable Holdings list, Add/Edit `Dialog`/`Drawer`, and Delete with Undo | 24 · DW4; 27 · DW2; 28 · DW1, DW2 |
| R51 | `/gold` in Desktop Sidebar, Tablet icon rail, and Phone 5-tab `BottomNav` (moving `Settings` to a Phone topbar gear button in `ScreenHeader`), plus a compact Gold summary card on `Home` below `TotalsStrip` when active holdings exist | 27 · DW1, DW4 |
| R52 | Global per-device **Privacy mode** toggle (eye icon in `ScreenHeader`, saved in `localStorage`) masking personal monetary amounts, balances, totals, chart readouts, gold weights/counts, and neutralizing negative-balance / P/L badges and colors across both Wallets and Gold while keeping row structure and public gold market prices visible | 26 · DW1–DW3; 27 · DW3 |

### Explicitly deferred

- Exchange rates, and transfers between wallets with different currencies (blocked, not converted)
- Budgets, recurring entries, receipt photos
- Importing bank statements or other apps' CSV formats
- Moving an existing non-transfer entry to another wallet via Edit (wallet is locked; delete & re-add or record a transfer instead)
- A "Delete my data from Drive" button (the person can trash `.treasury` themselves)
- Syncing settings across devices
- Tag colours and keeping unused tags
- Pruning old deletion markers from the Drive file
- Playwright end-to-end tests
- One Tap sign-in
- `Other` / custom gold brands (Antam and UBS only for now)
- Sold gold holdings and realized profit/loss tracking
- Multi-currency gold holdings (IDR only)
- Separate Gold CSV export/import (JSON backup covers everything; CSV stays entries-only)
- Historical gold price charts (snapshots are appended in Postgres to support this later)
- Multi-replica / horizontally scaled cron coordination (single Nitro container assumed)

## Verified platform facts

These were checked on 2026-12-12 against primary sources and the installed packages. Re-check them if a library is upgraded.

### Google sign-in (GIS token model)

[developers.google.com/identity/oauth2/web/guides/use-token-model](https://developers.google.com/identity/oauth2/web/guides/use-token-model)
- Tokens last `expires_in` seconds (about 3600) and there is **no refresh token**.
- Getting a new token requires a user gesture and shows a popup.
- `login_hint` skips the account chooser, and `prompt: ''` asks for consent only the first time.
- `hasGrantedAllScopes` checks the granted scopes, and `revoke(token, cb)` revokes a token.
- Popups need `Cross-Origin-Opener-Policy: same-origin-allow-popups`.

### Drive scopes and consent screen

[developers.google.com/workspace/drive/api/guides/api-specific-auth](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
- `drive.file` and `drive.appdata` are **non-sensitive**, so no verification is required to publish.
- Brand verification is only needed to show the name and logo.
- In **Testing**: at most 100 test users, and approvals expire after 7 days.
- `about.get?fields=user(...)` works with `drive.file` and returns `permissionId`, `displayName`, `emailAddress` and `photoLink`.

### Drive v3 files

[developers.google.com/workspace/drive/api/guides/manage-uploads](https://developers.google.com/workspace/drive/api/guides/manage-uploads)
- Multipart create works for files up to 5 MB.
- Update content with `PATCH …/upload/drive/v3/files/{id}?uploadType=media`, and download with `alt=media`.
- `version` increases with every change. **There is no ETag/`If-Match` in v3.**
- Quota is 325,000 units per minute per user. list costs 100, get 5, create/update 50, download 200.

### TanStack Start

Verified in `node_modules/@tanstack/start-plugin-core/dist/esm/{post-build,schema}.js` and `start-client-core/dist/esm/createStart.d.ts`:
- `createStart(() => ({ defaultSsr: false }))` makes routes render only in the browser.
- `spa: { enabled: true }` prerenders `/_shell.html` in a **post-build** hook.
- `vite-plugin-pwa` can't see that file (TanStack/router#4988 is open), so the service worker is generated by a script that runs after `vite build`.
- The Nitro vite plugin accepts `routeRules: { '<path>': { headers } }`, `handlers: [{ route, method, handler, env? }]`, and `plugins: ['./server/plugins/...']` (verified in `node_modules/nitro/dist/types/index.d.mts` and `node_modules/nitro/dist/docs/0.docs/{3.routing,12.plugins}.md`).
- Nitro plugins (`definePlugin((nitroApp) => { ... })`) run once on startup, must return `void` synchronously, and clean up background timers/pools via `nitroApp.hooks.hook('close', async () => ...)`.

### Storage

- localStorage is limited to about 5 MiB, while IndexedDB quotas are a share of disk.
- `navigator.storage.persist()` is granted silently by Chrome. Safari grants it by heuristics, which favour home-screen apps.
- iOS Safari wipes the storage of sites not used for 7 days, but installed home-screen apps keep their own counter of days of use.

### Packages (npm, 2026-12-12)

| Package | Version | Note |
|---|---|---|
| vitest | 5.1.2 | needs Vite ^6.4, ^7 or ^8 |
| @testing-library/jest-dom | 8 | needs Vitest 5; import from `/vitest` |
| dexie | 4.4.7 | |
| dexie-react-hooks | 4.4.0 | |
| fake-indexeddb | 6.2.9 | import `/auto` |
| workbox-build / workbox-window | 7.4.1 | |
| papaparse | 5.7.1 | |
| @types/google.accounts | 0.0.18 | |

`Intl` output contains NBSP (` `) characters, so tests normalize it.
