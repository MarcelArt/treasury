# 27 · Shell navigation update, `/gold` portfolio and price table screens, and Home summary card

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** `/gold` is a first-class destination in the Desktop Sidebar, Tablet icon rail, and Phone 5-tab `BottomNav` (with `Settings` moved to a compact Phone topbar gear button in `ScreenHeader`), displaying the full Gold portfolio summary, Today's Antam/UBS 1g buy/buyback cards, the full denomination Price Table (Buy, Buyback, Spread %), and the Holdings list with brand filter and per-holding P/L — plus a compact Gold summary card on `Home` whenever the person holds at least one active gold bar.

**Prerequisites:** [18](18-three-tier-app-shell.md) (three-tier shell), [22](22-desktop-screens-and-skeuomorph-cleanup.md) (`HomeScreen`), [24](24-gold-domain-valuation-and-i18n.md) (valuation engine & i18n), [25](25-gold-storage-sync-backup-and-price-cache.md) (`useGoldHoldings`, `useLatestGoldPrice`), [26](26-global-privacy-mode.md) (`PRIVACY_MASK`, global `privacyMode`).

**Ends when:** Navigation works across Phone, Tablet, and Desktop; `/gold` renders live/cached Antam & UBS prices, opens the full denomination Price Table, lists holdings with accurate P/L and privacy-mode masking; `Home` shows the compact Gold card only when active holdings exist; and `npm test` and `npm run typecheck` pass.

## Starting point

- `src/features/shell/nav-items.ts` exports a single `NAV_ITEMS` array (`home`, `wallets`, `history`, `summary`, `settings`) shared by `BottomNav.tsx` (5 columns) and `SideNav.tsx`.
- `src/features/shell/ScreenHeader.tsx` renders the 44px topbar (with the global privacy toggle added in step 26).
- `src/features/home/HomeScreen.tsx` renders `<TotalsStrip />`, the active wallets grid, and recent entries.
- `src/routes/_app/` holds the authenticated file routes (`/wallets`, `/history`, `/summary`, `/settings`, `/tags`); there is no `/gold` route yet.

Files to create or modify:

| Path | Change |
|---|---|
| `src/features/shell/nav-items.ts` | **modify**: add `gold` to `SIDE_NAV_ITEMS` (`home`, `wallets`, `gold`, `history`, `summary`, `settings`) and export `BOTTOM_NAV_ITEMS` (5 phone tabs: `home`, `wallets`, `gold`, `history`, `summary`) |
| `src/features/shell/BottomNav.tsx`, `src/features/shell/SideNav.tsx` | **modify**: add `Coins` icon for `gold`; `BottomNav` renders `BOTTOM_NAV_ITEMS` (`grid-cols-5`), `SideNav` renders `SIDE_NAV_ITEMS` |
| `src/features/shell/ScreenHeader.tsx`, `src/features/shell/AppShell.test.tsx` | **modify**: on Phone (`md:hidden`), render a compact `Settings` gear `<Link to="/settings">` icon button in the right toolbar so Settings stays 1 tap away |
| `src/routes/_app/gold.tsx` | **new**: thin TanStack file route rendering `<GoldScreen />` |
| `src/features/gold/GoldSummaryCard.tsx` | **new**: portfolio KPI card (Current value, Invested, Profit/Loss Rp & % badge, Total weight, Holdings count) with privacy-mode masking & P/L badge suppression |
| `src/features/gold/GoldPriceCards.tsx` | **new**: Today's 1g Antam & UBS Buy/Buyback cards (`allowPrivacy={false}`), `retrievedAt` / offline fallback indicator, manual refresh button, clicking a brand opens `GoldPriceTableOverlay` |
| `src/features/gold/GoldPriceTableOverlay.tsx` | **new**: responsive `Dialog` (`>= 768px`) / bottom `Drawer` (`< 768px`) displaying every scraped gram denomination for the selected brand (`Weight`, `Buy`, `Buyback`, `Spread %`, all `allowPrivacy={false}`) |
| `src/features/gold/GoldHoldingsList.tsx` | **new**: brand filter (`All` / `Antam` / `UBS`) + sorted holdings list (newest `purchasedAt` first) showing brand badge, weight, purchased date/time, buy price, buyback value (with subtle extrapolated hint when applicable), P/L Rp & %, optional note, linked wallet badge, and Edit/Delete actions |
| `src/features/gold/GoldScreen.tsx`, `src/features/gold/GoldScreen.test.tsx` | **new**: full `/gold` screen composing `ScreenHeader`, `GoldSummaryCard`, `GoldPriceCards`, `GoldHoldingsList`, and `GoldPriceTableOverlay` (step 28 wires the Add/Edit holding overlays into the buttons/callbacks) |
| `src/features/home/GoldHomeCard.tsx`, `src/features/home/HomeScreen.tsx`, `HomeScreen.test.tsx` | **new/modify**: compact Gold portfolio summary card rendered directly below `TotalsStrip` on `Home` only when active holdings exist, linking to `/gold` |

## Design

1. **Three-tier navigation (`nav-items.ts`, `BottomNav.tsx`, `SideNav.tsx`, `ScreenHeader.tsx`).** Keep the phone bottom bar at exactly 5 comfortable touch targets while putting `Settings` in the mobile topbar:

```ts
// src/features/shell/nav-items.ts (modify)
export const SIDE_NAV_ITEMS = [
  { to: '/', key: 'home', exact: true },
  { to: '/wallets', key: 'wallets', exact: false },
  { to: '/gold', key: 'gold', exact: false },
  { to: '/history', key: 'history', exact: false },
  { to: '/summary', key: 'summary', exact: false },
  { to: '/settings', key: 'settings', exact: false },
] as const satisfies readonly { to: string; key: NavKey; exact: boolean }[]

/** Phone bottom bar stays at 5 tabs; Settings moves to the mobile topbar gear button. */
export const BOTTOM_NAV_ITEMS = SIDE_NAV_ITEMS.filter((item) => item.key !== 'settings')
```

   In `ScreenHeader.tsx`, render `<Button asChild variant="ghost" size="icon-sm" className="size-7 text-muted-foreground hover:text-foreground md:hidden"><Link to="/settings" aria-label={m.nav.settings}><Settings className="size-4" aria-hidden="true" /></Link></Button>` right beside the privacy toggle (hide or highlight when already on `/settings`).

2. **Portfolio summary card (`src/features/gold/GoldSummaryCard.tsx`).** Follows Direction A (`Card`, `tabular-nums`, compact warm-stone/charcoal tokens — no dark neon gradients):
   - Header row: `Gold portfolio` title + P/L percentage `<Badge>` (sage `text-income` / `bg-income-muted` when `profit >= 0`, terracotta `text-expense` / `bg-expense-muted` when `< 0`; **hidden entirely** when `privacyMode` is `true` or `snapshot === null`).
   - Primary KPI: **Current value** (`<AmountText amount={summary.currentValue} currency="IDR" />`, or `m.gold.pricesUnavailable` when `currentValue === null`).
   - Secondary row: **Invested** (`<AmountText amount={summary.totalInvested} currency="IDR" />`), **Profit / Loss** (label switches to neutral `Profit / Loss` when `privacyMode` is `true`, `<AmountText amount={summary.profit} currency="IDR" tone={...} />`), **Total weight** (`privacyMode ? PRIVACY_MASK : formatWeightGrams(summary.totalWeightGrams, intlLocale)`), and **Holdings** (`privacyMode ? '•' : String(summary.itemCount)`).

3. **Today's prices & full denomination Price Table (`GoldPriceCards.tsx`, `GoldPriceTableOverlay.tsx`).**
   - Displays two compact clickable cards side-by-side (`Antam` and `UBS`) showing the `1` gram **Buy** and **Buyback** prices via `<AmountText ... allowPrivacy={false} />` — public market rates remain readable even in Privacy mode.
   - Header shows `Today's prices`, `per gram`, the formatted `retrievedAt` timestamp (or `Offline — last updated …` when `isOfflineFallback` is `true`), and a compact refresh icon button calling `refetch()`.
   - When `snapshot === null` and an error occurred, renders an inline error notice with a `Retry` button without blocking access to the user's holdings list.
   - Clicking either card opens `GoldPriceTableOverlay` (`Dialog` on `>= 768px`, `Drawer` on `< 768px`) rendering `buildBrandPriceTable(brand, snapshot)` in a compact `Table`: `Weight` (`0.5 g`, `1 g`, …), `Buy`, `Buyback`, and `Spread` (`X.XX%`).

4. **Holdings list (`src/features/gold/GoldHoldingsList.tsx`).**
   - Filter bar (`All`, `Antam`, `UBS`) + holding count.
   - Each holding renders in a compact flat card/row (`tabular-nums`):
     - Brand badge (`Antam` / `UBS`), weight (`5 g`, masked as `••••` in privacy mode), formatted `purchasedAt` date + time, optional `note`, and linked wallet chip (`Linked to <walletName>`) when `holding.linkedEntryId` resolves to an entry.
     - 3-column metrics strip: **Buy price**, **Buyback** (with subtle `est.` indicator when `valuation.method === 'extrapolated'`), and **Profit / Loss** Rp + `%` badge (P/L % badge hidden and P/L ink neutralized when `privacyMode` is `true`).
     - Row action buttons (`Edit`, `Delete`) calling callbacks provided by `GoldScreen` (wired to the real overlays and Undo delete in step 28; placeholder no-ops or disabled until step 28 lands).

5. **Compact Home card (`src/features/home/GoldHomeCard.tsx` + `HomeScreen.tsx`).**
   - `HomeScreen` calls `useGoldHoldings()` and `useLatestGoldPrice()`.
   - Only when `(goldHoldings?.length ?? 0) > 0`, render `<GoldHomeCard holdings={goldHoldings} snapshot={snapshot} />` directly below `<TotalsStrip totals={totals} />` and above the Wallets section.
   - Shows `Gold portfolio`, Current value, Total weight, P/L % badge (hidden in privacy mode), and links to `/gold`.

## Tests

Run `npm test` and `npm run typecheck`.

| File | Interface under test | Setup → action → expected |
|---|---|---|
| `src/features/shell/AppShell.test.tsx` | `BottomNav`, `SideNav`, `ScreenHeader` | Phone nav renders 5 tabs (`Home`, `Wallets`, `Gold`, `History`, `Summary`) without `Settings`, while `ScreenHeader` renders the mobile `Settings` link. Desktop/Tablet `SideNav` renders all 6 items including `Gold` and `Settings`. |
| `src/features/gold/GoldScreen.test.tsx` | `GoldScreen`, `GoldPriceTableOverlay` | Render `/gold` with `FakeGoldPriceClient` returning Antam & UBS prices and 2 holdings (1 exact `5g` Antam, 1 custom `1.5g` UBS) → summary shows exact total weight `6.5 g`, invested total, buyback current value, and profit/loss %. Click `Antam` price card → Price Table overlay opens showing all denominations sorted ascending with Buy, Buyback, and Spread %. Toggle Privacy mode → summary & holding amounts/weights/counts mask to `••••••` and P/L badges hide, while Today's 1g prices and Price Table stay visible. Network failure with no cache → error banner with Retry appears while holdings still render. |
| `src/features/home/HomeScreen.test.tsx` | `HomeScreen`, `GoldHomeCard` | With 0 gold holdings → no Gold card rendered on Home. With 1+ gold holdings → compact Gold card renders below `TotalsStrip` linking to `/gold`, and respects Privacy mode. |

**Manual check:** Run `npm run dev` with local Postgres seeded (from step 23), open `/gold` on phone (`< 768px`) and desktop (`>= 1024px`) viewports, click both `Antam` and `UBS` price cards to inspect the full denomination table, toggle the eye icon in the topbar, and confirm personal values mask while public market prices stay visible.

## Done when

- **DW1:** `/gold` is reachable from Desktop Sidebar, Tablet icon rail, and Phone's 5-tab `BottomNav`, and `Settings` is accessible from the Phone `ScreenHeader` gear button.
- **DW2:** `/gold` displays Portfolio Summary (Current Value, Invested, Profit/Loss Rp & %, Total Weight, Holdings count), Today's 1g Antam & UBS cards, the full denomination Price Table (Buy, Buyback, Spread %), and the filterable Holdings list.
- **DW3:** Privacy mode masks personal gold values, weights, counts, and P/L badges/colors while keeping Today's prices and the Price Table visible.
- **DW4:** `Home` renders the compact Gold summary card below `TotalsStrip` only when the person has at least one active gold holding.
- **DW5:** `npm test` and `npm run typecheck` pass.
