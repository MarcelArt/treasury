# 18 · Three-tier responsive app shell and retiring global `+`

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** `AppShell` adapts cleanly across Phone (`< 768px`), Tablet (`768–1023px`), and Desktop (`>= 1024px`) following Direction A ("Linear Compact"), lists active wallets with live balances directly inside the collapsible Desktop `Sidebar` for 1-click switching, replaces bulky headers with a `44px` compact top bar, and removes global entry-creation triggers (`Fab` and sidebar `AddEntryKey`) along with the old `150px` mobile bottom dead zone.

**Prerequisites:** [17](17-shadcn-foundation-and-tokens.md).

**Ends when:** Phones show a compact `52px` 5-tab bottom bar with no floating `+` button; Tablets (`768–1023px`) show a slim `56px` icon-rail sidebar with tooltips; Desktops (`>= 1024px`) show a `212px` collapsible `Sidebar` containing primary destinations, the active wallets list (with negative balances highlighted in `text-expense`), `+ New wallet`, and `SyncIndicator`; and `npm test` and `npm run typecheck` pass.

## Starting point

- `src/features/shell/AppShell.tsx` switches only once at `md:` (`md:grid-cols-[232px_minmax(0,1fr)]`), pads `<main>` by `pb-[calc(150px+var(--sa-bottom))]` on phones to clear the floating `+` key, and mounts `<Fab />`.
- `src/features/shell/Fab.tsx` exports `Fab` (64px round floating button on phones) and `AddEntryKey` (52px pill button inside `SideNav`), both linking globally to `/entries/new`.
- `src/features/shell/SideNav.tsx` renders a fixed `232px` column from `md:` up with the 5 `NAV_ITEMS`, `<AddEntryKey />`, and `<SyncIndicator />`. It does not list wallets and cannot collapse.
- `src/features/shell/BottomNav.tsx` renders the 5 destinations on phones.
- `src/features/shell/ScreenHeader.tsx` renders large `24–26px` titles with generous top/side padding.
- `src/lib/settings/device-settings.ts` stores `{ language, theme, lastWalletId }` in `localStorage` key `treasury.settings`.
- `src/lib/db/ledger-context.tsx` exports `useLedger()`, which throws if mounted without `LedgerProvider` (as in standalone `AppShell.test.tsx`).

Files to create, modify, or delete:

| Path | Change |
|---|---|
| `src/lib/settings/device-settings.ts`, `src/lib/settings/device-settings.test.ts` | **modify**: add `sidebarCollapsed: boolean` (default `false`) persisted per device |
| `src/lib/db/ledger-context.tsx` | **modify**: add `useOptionalLedger(): LedgerContextValue \| null` so shell components degrade gracefully when rendered outside `LedgerProvider` in unit tests |
| `src/components/AppMark.tsx` | **new**: extract the geometric `AppMark` SVG badge from `src/features/ui/Icon.tsx` |
| `src/features/shell/AppShell.tsx` | **modify**: three-tier grid (`<768px` single column + `BottomNav`, `768–1023px` `56px` icon rail + `1fr`, `>=1024px` `212px` or `52px` collapsed `Sidebar` + `minmax(0,1fr)`), compact `pb-[calc(56px+var(--sa-bottom))] md:pb-0`, remove `Fab` |
| `src/features/shell/SideNav.tsx` | **modify**: `lucide-react` icons, Tablet `56px` icon-rail mode (`md:flex lg:hidden` or responsive rail), Desktop collapsible `212px`/`52px` sidebar with `Active wallets` section (`Pribadi`, `Katering`, `Sewa rumah` negative in `text-expense`, etc.), `+ New wallet` Dialog trigger, and `SyncIndicator` footer |
| `src/features/shell/BottomNav.tsx` | **modify**: compact `52px` flat `bg-card border-t border-border` 5-tab bar with `lucide-react` icons (`18px`) and `12px` labels that fit Indonesian (`Pengaturan`, `Ringkasan`) |
| `src/features/shell/ScreenHeader.tsx` | **modify**: compact `44px` (`h-11`) single-line top bar (`border-b border-border bg-card px-3 md:px-4`) with desktop sidebar collapse button (`PanelLeft`), title, optional inline slot (balance/badges), and right-aligned action slot |
| `src/features/shell/Fab.tsx` | **delete**: global `+` FAB and sidebar `AddEntryKey` are retired |
| `src/features/shell/AppShell.test.tsx` | **modify**: verify 5 destinations, absence of global `Add entry` button/FAB, desktop sidebar collapse persistence, and 1-click active wallet links when mounted with `renderApp` |

## Design

1. **Per-device sidebar collapse state (`src/lib/settings/device-settings.ts`).** Extend `DeviceSettings` without breaking existing stored JSON:

```ts
// src/lib/settings/device-settings.ts (modify)
export interface DeviceSettings {
  language: Language
  theme: ThemePreference
  lastWalletId: string | null
  sidebarCollapsed: boolean
}
```

   In `defaultSettings()`, set `sidebarCollapsed: false`; in `parse()`, parse `typeof s.sidebarCollapsed === 'boolean' ? s.sidebarCollapsed : false`.

2. **Three-tier shell (`src/features/shell/AppShell.tsx` and `SideNav.tsx`).**
   - **Phone (`< 768px`)**: `<main className="min-h-dvh min-w-0 pb-[calc(56px+var(--sa-bottom))] md:pb-0">` above `<BottomNav />`. No floating `+` button.
   - **Tablet (`768px – 1023px`)**: sticky `56px` left icon-rail (`border-r border-sidebar-border bg-sidebar`) showing `AppMark`, the 5 destinations with `Tooltip` labels, active wallet indicator, and compact `SyncIndicator` icon at the bottom.
   - **Desktop (`>= 1024px`)**: sticky `Sidebar` whose width is `212px` when expanded (`!sidebarCollapsed`) and `52px` when collapsed (`sidebarCollapsed`). When expanded and inside `LedgerProvider`, render an **`Active wallets`** group below the 5 primary links:

```tsx
// src/features/shell/SideNav.tsx (modify — wallet group excerpt)
{!collapsed && activeWallets && (
  <div className="mt-3 flex flex-col gap-0.5 border-t border-sidebar-border pt-2.5">
    <div className="flex items-center justify-between px-2 pb-1">
      <span className="text-xs font-medium text-muted-foreground">{m.wallets.activeGroup}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-6"
        aria-label={m.wallets.newWallet}
        onClick={() => setCreatingWallet(true)}
      >
        <PlusIcon className="size-3.5" />
      </Button>
    </div>
    {activeWallets.map((wallet) => {
      const balance = balances.get(wallet.id) ?? 0
      return (
        <Link
          key={wallet.id}
          to="/wallets/$walletId"
          params={{ walletId: wallet.id }}
          className="flex h-8 items-center justify-between gap-2 rounded-md px-2 text-[13px] no-underline hover:bg-sidebar-accent"
          activeProps={{ className: 'border border-sidebar-border bg-sidebar-accent font-semibold text-sidebar-accent-foreground' }}
          inactiveProps={{ className: 'font-medium text-sidebar-foreground' }}
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <span
              aria-hidden="true"
              className={cn('size-1.5 flex-none rounded-full', balance < 0 ? 'bg-expense' : 'bg-income')}
            />
            <span className="truncate">{wallet.name}</span>
          </span>
          <AmountText
            amount={balance}
            currency={wallet.currency}
            tone="balance"
            className="text-xs font-medium"
          />
        </Link>
      )
    })}
  </div>
)}
```

3. **Compact `44px` `ScreenHeader` (`src/features/shell/ScreenHeader.tsx`).** Replace the tall v1 header with a single `h-11` (`44px`) toolbar (`sticky top-0 z-20 flex h-11 items-center justify-between gap-3 border-b border-border bg-card px-3 pt-[var(--sa-top)] md:px-4`) accepting `{ title, leading, meta, actions }`. On desktop (`lg:`), `ScreenHeader` includes a `size-7` `PanelLeftIcon` toggle button that flips `deviceSettings.update({ sidebarCollapsed: !sidebarCollapsed })`. On phones (`md:hidden`), when `actions` is empty it shows `<SyncIndicator compact />` on the right.

## Tests

| File | Interface under test | Setup → action → expected |
|---|---|---|
| `src/lib/settings/device-settings.test.ts` (**modify**) | `sidebarCollapsed` | Defaults to `false`; `deviceSettings.update({ sidebarCollapsed: true })` persists `"sidebarCollapsed":true` in `localStorage`. |
| `src/features/shell/AppShell.test.tsx` (**modify**) | `AppShell`, `SideNav`, `BottomNav` | (a) All 5 destinations render as links in English and Indonesian with `aria-current="page"` on the active route. (b) `queryByRole('link', { name: en.nav.add })` is `null` (global `+` FAB and sidebar Add entry button are gone). (c) Mounted via `renderApp` with two active wallets (`Pribadi`, `Sewa rumah` negative) and one archived wallet: the desktop sidebar lists `Pribadi` and `Sewa rumah` with their balances, omits the archived wallet, and clicking `Pribadi` navigates to `/wallets/<id>`. (d) Clicking the sidebar collapse toggle sets `deviceSettings.get().sidebarCollapsed === true`. |

```bash
npm test && npm run typecheck
```

**Manual check (`npm run dev`):**
1. Resize the browser across `390px` (phone bottom nav, no floating `+` button), `820px` (56px icon rail + full-width main area), and `1366px` (212px sidebar with `Active wallets` + full-width main area). Click the topbar sidebar button at `1366px` to collapse and expand the sidebar, then reload to confirm the state persists.

## Done when

1. Phone (`< 768px`), Tablet (`768–1023px`), and Desktop (`>= 1024px`) render their distinct navigation chrome with no `max-w-[760px]` shell constraint and no `150px` phone bottom gap.
2. Global `Fab` and sidebar `AddEntryKey` are removed (`src/features/shell/Fab.tsx` deleted).
3. The Desktop `Sidebar` lists non-archived wallets with live formatted balances for 1-click navigation and collapses/expands persistently per device.
4. `ScreenHeader` renders as a `44px` compact flat toolbar.
5. `npm test` and `npm run typecheck` pass.
