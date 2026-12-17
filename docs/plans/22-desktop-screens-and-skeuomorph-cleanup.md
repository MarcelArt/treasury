# 22 · Desktop scaling for Home, History, Summary, Tags, Settings and final skeuomorph cleanup

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** Every remaining screen (`Home`, `History`, `Summary`, `Tags`, `Settings`, `Sign in`, `Privacy`) is migrated to compact flat `shadcn/ui` components and scales cleanly to desktop widths (`>= 1024px` / `>= 1280px`). `Home` becomes a multi-column desktop dashboard where each wallet card offers a quick `+` button jumping directly into that wallet's `AddEntryOverlay` (`/wallets/$walletId?add=expense`). Global `/history` renders a compact cross-wallet `Table` (`Date`, `Wallet`, `Description`, `Debit`, `Credit` — without a cross-wallet `Balance` column) on Tablet/Desktop and opens `EditEntryOverlay` on row click. Legacy custom UI files and all skeuomorphic CSS utilities and Hanken Grotesk font files are deleted.

**Prerequisites:** [17](17-shadcn-foundation-and-tokens.md), [18](18-three-tier-app-shell.md), [20](20-wallet-scoped-entry-overlays.md), [21](21-wallet-accounting-ledger-screen.md).

**Ends when:** No component in `src/` references legacy `.key`, `.commit`, `.plate`, `.slot`, `.readout`, `.pad-key`, or `src/features/ui/*`, every screen uses compact `shadcn/ui` primitives and full desktop layout rules, `npm run build` precaches Geist fonts cleanly, and `npm test` and `npm run typecheck` pass.

## Starting point

- `src/features/home/HomeScreen.tsx`, `TotalsStrip.tsx`, and `WalletCard.tsx` cap content at `md:max-w-[760px]`, use `.readout` and `.plate` 3D tiles in a 2-column grid, and render `<EntryList showWallet />` linking to `/entries/$entryId`.
- `src/features/history/HistoryScreen.tsx`, `FilterSheet.tsx`, and `ActiveFilterChips.tsx` cap content at `md:max-w-[760px]`, open a `384px` right editor split pane on tablets, and render day-grouped `<EntryList>`.
- `src/features/summary/SummaryScreen.tsx`, `CurrencyCards.tsx`, `MonthlyBarChart.tsx`, `MonthSwitcher.tsx`, and `TagBreakdown.tsx` use `.plate`, `.readout`, `.key`, and custom `SlideSwitch`.
- `src/features/tags/TagsScreen.tsx`, `RenameTagDialog.tsx`, and `DeleteTagDialog.tsx` use custom `Dialog`, `.key`, `.floating`, and hand-rolled `TagMenu`.
- `src/features/settings/SettingsScreen.tsx`, `SettingsSection.tsx`, `InstallSection.tsx`, `src/features/auth/{AccountSection,SignInScreen,SignOutDialog}.tsx`, `src/features/sync/{SyncIndicator,SyncSection}.tsx`, `src/features/backup/{BackupSection,ImportDialog}.tsx`, and `src/features/privacy/PrivacyPage.tsx` use `.plate`, `.key`, `.ink`, `.ink-danger`, `SlideSwitch`, and `src/features/ui/Dialog.tsx`.

Files to modify or delete:

| Path | Change |
|---|---|
| `src/features/home/{HomeScreen.tsx,TotalsStrip.tsx,WalletCard.tsx,HomeScreen.test.tsx}` | **modify**: uncapped desktop dashboard, compact currency totals strip, `1/2/3/4`-column responsive `WalletCard` grid with per-card quick `+` link (`/wallets/$walletId?add=expense`), recent entries `Table` (`>=768px`) / stacked rows (`<768px`), and `EditEntryOverlay` for clicked recent rows |
| `src/features/history/{HistoryScreen.tsx,FilterSheet.tsx,ActiveFilterChips.tsx,HistoryScreen.test.tsx}` | **modify**: uncapped full-width workspace, inline compact filter bar on `>=768px` + filter `Drawer` on `<768px`, 5-column cross-wallet `Table` (`Date`, `Wallet`, `Description` with tags & `⇄` transfer badge, `Debit`, `Credit`) on `>=768px`, compact stacked rows on `<768px`, and `EditEntryOverlay` (`?entry=<id>`) replacing the old `384px` side pane |
| `src/features/summary/{SummaryScreen.tsx,CurrencyCards.tsx,MonthSwitcher.tsx,MonthlyBarChart.tsx,TagBreakdown.tsx,SummaryScreen.test.tsx}` | **modify**: `44px` `ScreenHeader`, compact `MonthSwitcher` + `shadcn` `Select` wallet picker, flat `Card` containers, `ToggleGroup` chart currency switcher |
| `src/features/tags/{TagsScreen.tsx,RenameTagDialog.tsx,DeleteTagDialog.tsx,TagsScreen.test.tsx}` | **modify**: `shadcn` `Card` table/list, `DropdownMenu` row actions, `Dialog` / `AlertDialog` confirmations |
| `src/features/settings/{SettingsScreen.tsx,SettingsSection.tsx,InstallSection.tsx,SettingsScreen.test.tsx,InstallSection.test.tsx}` | **modify**: `ToggleGroup` for Language and Theme, compact `Card` sections (`max-w-3xl`) |
| `src/features/auth/{SignInScreen.tsx,AccountSection.tsx,SignOutDialog.tsx,SignInScreen.test.tsx,SignOutDialog.test.tsx}`, `src/features/sync/{SyncIndicator.tsx,SyncSection.tsx,SyncIndicator.test.tsx}`, `src/features/backup/{BackupSection.tsx,ImportDialog.tsx,BackupSection.test.tsx}`, `src/features/privacy/{PrivacyPage.tsx,PrivacyPage.test.tsx}` | **modify**: migrate to `shadcn` `Card`, `Button`, `Badge`, `Dialog`, `AlertDialog`, `Checkbox`, and `lucide-react` icons |
| `src/features/ui/{Dialog.tsx,Sheet.tsx,SlideSwitch.tsx,Icon.tsx,use-modal.ts}`, `src/features/entries/{EntryList.tsx,EntryList.test.tsx,EntryRow.tsx,EntryRow.test.tsx,WalletSelect.tsx}` | **delete** (all callers migrated to `shadcn/ui` tables/lists, `AppMark`, and `lucide-react`) |
| `src/styles.css`, `public/fonts/hanken-grotesk-*.woff2` | **modify** / **delete**: remove transitional `--color-bg`/`--color-fg` aliases, all legacy `@utility` skeuomorphic blocks (`plate`, `slot`, `readout`, `key`, `commit`, `ink`, `ink-danger`, `floating`, `unavailable`, `pad-key`, `pad-key-fn`, `option-on`, `slide-thumb`), and unused Hanken Grotesk font files |

## Design

1. **Multi-column Desktop `HomeScreen` and `WalletCard` quick `+` (`src/features/home/HomeScreen.tsx`, `WalletCard.tsx`).**
   - `ScreenHeader` (`44px`) shows `"Treasury"` (or `"Home"`).
   - `TotalsStrip`: flat bordered `Card` bar (`flex flex-wrap items-baseline gap-x-6 gap-y-2 px-3.5 py-2.5`) showing one total per active currency (`IDR`, `USD`), never converted.
   - Wallet grid: `grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`. Each `WalletCard` is a flat `Card` (`p-3`) linking to `/wallets/$walletId`, with a dedicated quick-add icon button in its top-right corner that navigates directly into that wallet with `AddEntryOverlay` open:

```tsx
// src/features/home/WalletCard.tsx (modify)
<div className="relative flex flex-col justify-between gap-2 rounded-lg border border-border bg-card p-3 transition-colors hover:bg-accent/40">
  <div className="flex items-start justify-between gap-2">
    <Link
      to="/wallets/$walletId"
      params={{ walletId: wallet.id }}
      className="min-w-0 flex-1 no-underline after:absolute after:inset-0"
    >
      <span className="block truncate text-sm font-semibold text-foreground">{wallet.name}</span>
      <span className="text-xs text-muted-foreground">{wallet.currency}</span>
    </Link>
    <Link
      to="/wallets/$walletId"
      params={{ walletId: wallet.id }}
      search={{ add: 'expense' }}
      aria-label={m.entries.addToWallet(wallet.name)}
      className="relative z-10 inline-flex size-7 flex-none items-center justify-center rounded-md border border-border bg-background text-foreground hover:bg-primary hover:text-primary-foreground"
    >
      <PlusIcon className="size-3.5" />
    </Link>
  </div>
  <div className="flex items-baseline justify-between gap-2">
    <AmountText amount={balance} currency={wallet.currency} tone="balance" className="text-base font-semibold" />
    {balance < 0 && (
      <Badge variant="outline" className="border-expense text-expense">
        <TriangleAlertIcon className="size-3" />
        {m.wallets.belowZero}
      </Badge>
    )}
  </div>
</div>
```

   - Recent entries (up to 10 across active wallets): on `>= 768px`, render the compact 5-column cross-wallet `CrossWalletEntryTable` (`Date`, `Wallet`, `Description` with tags + `⇄` transfer badge, `Debit`, `Credit`); on `< 768px`, render compact stacked rows. Clicking a row opens `EditEntryOverlay` in place.

2. **Global `/history` cross-wallet `Table` (`src/features/history/HistoryScreen.tsx`).**
   - Shares `CrossWalletEntryTable` (`@tanstack/react-table` v9 + `shadcn` `<Table>`) on Tablet & Desktop (`>= 768px`): columns `Date`, `Wallet` (wallet name + currency badge), `Description` (description + tag badges + `⇄ To/From <Wallet>` badge), `Debit` (formatted in that row's wallet currency when `kind === 'income'`, else `—`), and `Credit` (formatted in that row's wallet currency when `kind === 'expense'`, else `—`). **No `Balance` column**, because `/history` spans multiple wallets and currencies.
   - Desktop/Tablet renders an inline compact filter bar (`Search` input, `Wallet` `Select` including `(archived)` wallets, `Type` `ToggleGroup`, `Date range` preset/custom `Popover`, `Tags` `Popover`, `Clear all`); Phone renders search + `Filters` button with active count badge opening a bottom filter `Drawer` + removable `ActiveFilterChips`.
   - Clicking any row sets `?entry=<id>` via `onFiltersChange` and opens `<EditEntryOverlay entryId={filters.entry} open onOpenChange={...} />` on **all** screen sizes (retiring the old `384px` right editor column).

3. **Remaining screens & final skeuomorph purge.**
   - Migrate `SummaryScreen`, `TagsScreen`, `SettingsScreen` (`ToggleGroup` for `English | Bahasa Indonesia` and `System | Light | Dark`), `AccountSection`, `SyncSection`, `BackupSection`, `ImportDialog`, `InstallSection`, `SignOutDialog`, `SignInScreen`, and `PrivacyPage` to `shadcn/ui` components and `lucide-react` icons.
   - Delete `src/features/ui/*`, `EntryList.tsx`, `EntryRow.tsx`, `WalletSelect.tsx`, `public/fonts/hanken-grotesk-*.woff2`, and all legacy `@utility` rules and transitional `--color-*` aliases in `src/styles.css`.

## Tests

| File | Interface under test | Setup → action → expected |
|---|---|---|
| `src/features/home/HomeScreen.test.tsx` (**modify**) | `HomeScreen`, `WalletCard` | (a) Displays per-currency totals, active wallet cards (negative `Sewa rumah` marked `Below zero`), and recent entries; omits archived wallets. (b) Clicking a wallet card's quick `+` link navigates to `/wallets/<id>?add=expense`. (c) Empty ledger shows `"Create your first wallet"` and opens `WalletForm`. |
| `src/features/history/HistoryScreen.test.tsx` (**modify**) | `HistoryScreen` | (a) 250 seeded entries paginate 100 → 200 via `Show more`. (b) Debounced `q`, `wallet`, `type`, `tags`, and `from`/`to` filters narrow rows and sync to `onFiltersChange`. (c) On Desktop (`>=768px`), renders `Date`, `Wallet`, `Description`, `Debit`, and `Credit` column headers (and no `Balance` header); clicking a row sets `entry: <id>` and opens `EditEntryOverlay` `Dialog`. |
| `src/features/summary/SummaryScreen.test.tsx`, `MonthlyBarChart.test.tsx`, `src/features/tags/TagsScreen.test.tsx`, `src/features/settings/SettingsScreen.test.tsx`, `InstallSection.test.tsx`, `src/features/auth/SignInScreen.test.tsx`, `SignOutDialog.test.tsx`, `src/features/sync/SyncIndicator.test.tsx`, `src/features/backup/BackupSection.test.tsx`, `src/features/privacy/PrivacyPage.test.tsx` (**modify**) | All migrated feature screens | Update accessible queries where `ToggleGroup` / `DropdownMenu` / `AlertDialog` roles replace v1 custom widgets; all behavioral assertions continue to pass. |

```bash
npm test && npm run typecheck && npm run build
```

**Manual check (`npm run preview`):**
1. Run `npm run build && npm run preview`. Verify `build-sw` precaches `geist-latin*.woff2` with 0 warnings. Inspect Home, Wallets, Wallet Ledger, History, Summary, Tags, Settings, Sign-in, and Privacy at `390×844`, `820×1180`, and `1440×900` in Light & Dark and English & Bahasa Indonesia. Take DevTools offline and reload `/wallets/<id>` to confirm offline PWA loading still works.

## Done when

1. `Home` scales across `1–4` columns on desktop, and each `WalletCard`'s quick `+` button opens that wallet's `AddEntryOverlay`.
2. Global `/history` renders the 5-column cross-wallet `Table` (`Date | Wallet | Description | Debit | Credit`) on Tablet/Desktop, compact rows on Phone, and edits entries via `EditEntryOverlay`.
3. `Summary`, `Tags`, `Settings`, `Sign in`, `Backup`, `Sync`, and `Privacy` use compact flat `shadcn/ui` components with zero 3D skeuomorphic styles.
4. Legacy `src/features/ui/*`, `EntryList`/`EntryRow`, Hanken Grotesk font files, and skeuomorphic `@utility` CSS blocks are deleted.
5. `npm test`, `npm run typecheck`, and `npm run build` pass.
