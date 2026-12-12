# Treasury: implementation plan

Treasury is a mobile-first, offline-capable cash-flow ledger:
- People sign in with Google and record income, expenses and transfers across several **wallets**.
- Their ledger is kept on the device first, then synced to a file in **their own Google Drive**.
- The host (a Nitro server in Docker behind a Cloudflare tunnel at `https://treasury.bangmarcel.art`) never sees ledger data or Google credentials.

The plan came out of a grilling session in chat; there is no separate spec file. The requirements agreed there are listed [below](#agreed-requirements) and carried into the steps.

- **Glossary:** [CONTEXT.md](../../CONTEXT.md) defines Wallet, Entry, Income, Expense, Transfer, Amount, Balance, Tag, Occurred at, Ledger, Local copy, Drive copy, Sync and Backup. Use these words in code, UI copy and commits.
- **Decisions:**
  - [ADR-0001](../adr/0001-browser-only-google-authorization.md): browser-only Google authorization with an hourly reconnect
  - [ADR-0002](../adr/0002-local-first-ledger-merged-into-one-drive-file.md): local-first ledger merged into one Drive file
  - [ADR-0003](../adr/0003-amounts-stored-as-hundredths.md): amounts stored as hundredths
  - [ADR-0004](../adr/0004-transfers-as-linked-entry-pairs.md): transfers as linked entry pairs
  - [ADR-0005](../adr/0005-nitro-with-client-only-rendering.md): Nitro with browser-only rendering, and the service worker built after Vite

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

```
01 ─┐
    ├─ 03 ─┐
02 ─┤      ├─ 06 ─ 07 ─ 08 ─┬─ 09 ─ 10 ─┬─ 11
    └─ 04 ─ 05 ─┘           │           └─ 12
                            ├─ 13 ─ 14
                            └─ 15 ─────────────── 16 (after all)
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
- **Framework skills:** `AGENTS.md` asks agents to load local skills with `npm exec --no -- intent list`, but **the `intent` CLI is not installed**, so that command fails. Install `@tanstack/intent` if you want the CLI. Otherwise read the vendored skill files directly; the steps name the relevant ones:
  - `node_modules/@tanstack/router-core/skills/router-core/{auth-and-guards,search-params,navigation}/SKILL.md`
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

### Explicitly deferred

- Exchange rates, and transfers between wallets with different currencies (blocked, not converted)
- Budgets, recurring entries, receipt photos
- Importing bank statements or other apps' CSV formats
- A "Delete my data from Drive" button (the person can trash `.treasury` themselves)
- Syncing settings across devices
- Tag colours and keeping unused tags
- Pruning old deletion markers from the Drive file
- Playwright end-to-end tests
- One Tap sign-in
- Any server-side feature (Nitro is kept for later)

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
- The Nitro vite plugin accepts `routeRules: { '<path>': { headers } }`.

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
