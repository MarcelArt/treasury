# 26 · Global Privacy mode across Wallets, Home, History, Summary and Gold

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** A single device-local **privacy mode** toggle (eye icon in the shared `ScreenHeader` topbar) masks personal balances, amounts, totals, chart readouts, and negative/positive direction cues across Home, Wallets, Wallet Ledger, History, Summary, Sidebar, and Gold — while keeping row structure, descriptions, dates, and public gold market prices visible.

**Prerequisites:** [03](03-app-shell-i18n-theme.md) (`DeviceSettings`, `ScreenHeader`), [18](18-three-tier-app-shell.md) (`SideNav`, `ScreenHeader`), [21](21-wallet-accounting-ledger-screen.md) (Wallet ledger), [22](22-desktop-screens-and-skeuomorph-cleanup.md) (`HomeScreen`, `SummaryScreen`, `MonthlyBarChart`), [24](24-gold-domain-valuation-and-i18n.md) (`m.privacy.*` i18n keys).

**Ends when:** Toggling Privacy mode in `ScreenHeader` persists in `localStorage` (`treasury.settings`), masks every monetary amount and neutralizes profit/loss and negative-balance color indicators across all cash-flow screens, leaves `allowPrivacy={false}` public market rates unmasked, and passes `npm test` and `npm run typecheck`.

## Starting point

- `src/lib/settings/device-settings.ts` stores `language`, `theme`, `lastWalletId`, and `sidebarCollapsed` in `localStorage` under `SETTINGS_KEY = 'treasury.settings'`.
- `src/features/money/AmountText.tsx` formats nearly every monetary value in Treasury (`TotalsStrip`, `WalletCard`, `SideNav`, `WalletDetail`, `WalletLedgerTable`, `WalletLedgerMobileList`, `CrossWalletEntryTable`, `CurrencyCards`, `TagBreakdown`).
- `src/features/shell/ScreenHeader.tsx` renders the sticky 44px topbar shared by every authenticated screen.
- `src/features/home/WalletCard.tsx` renders a red `Below zero` badge when `balance < 0`, and `src/features/shell/SideNav.tsx` renders a red/green balance dot per wallet.
- `src/features/summary/MonthlyBarChart.tsx` formats amounts directly via `formatAmount` (not `AmountText`) for its hover readout, Y-axis max label, SVG `aria-label`, and sr-only data table.
- `src/features/summary/CurrencyCards.tsx` applies `text-income` / `text-expense` classes on `AmountText`.

Files to create or modify:

| Path | Change |
|---|---|
| `src/lib/settings/device-settings.ts`, `device-settings.test.ts` | **modify**: add `privacyMode: boolean` (default `false`) to `DeviceSettings`, `defaultSettings`, and `parse` |
| `src/features/money/AmountText.tsx`, `src/features/money/AmountText.test.tsx` | **modify/new**: read `privacyMode` from `useDeviceSettings()`, support `allowPrivacy?: boolean` (default `true`), mask text as `••••••` with `data-masked="true"`, `data-sign="masked"`, neutral `text-muted-foreground` ink, and `aria-label={m.privacy.maskedLabel}` |
| `src/features/shell/ScreenHeader.tsx`, `src/features/shell/AppShell.test.tsx` | **modify**: render a compact global `PrivacyToggle` (`Eye` / `EyeOff` icon button) in `ScreenHeader`'s right action cluster on every viewport |
| `src/features/home/WalletCard.tsx` | **modify**: hide the `Below zero` warning badge when `privacyMode` is `true` |
| `src/features/shell/SideNav.tsx` | **modify**: use neutral `bg-muted-foreground/50` dot instead of `bg-expense`/`bg-income` (and hide the collapsed monogram red dot) when `privacyMode` is `true` |
| `src/features/summary/CurrencyCards.tsx` | **modify**: omit `text-income` / `text-expense` overrides when `privacyMode` is `true` |
| `src/features/summary/MonthlyBarChart.tsx`, `MonthlyBarChart.test.tsx` | **modify**: mask `money()` to `'••••••'` and neutralize hover income/expense ink when `privacyMode` is `true` |
| `src/features/wallets/WalletLedgerTable.tsx`, `WalletLedgerMobileList.tsx` | **modify**: ensure any direct negative-balance ink/class outside `AmountText` is neutralized when `privacyMode` is `true` |

## Design

1. **Device setting (`src/lib/settings/device-settings.ts`).** Extend `DeviceSettings` with `privacyMode: boolean` (default `false`), parsed with `typeof s.privacyMode === 'boolean' ? s.privacyMode : defaults.privacyMode`. Because `deviceSettings` stays in `localStorage` only, privacy mode is never synced to Drive and never enters backups.

2. **Centralized masking in `AmountText` (`src/features/money/AmountText.tsx`).** Export `PRIVACY_MASK = '••••••'` so Gold weight/count helpers share the exact same mask character:

```tsx
// src/features/money/AmountText.tsx (modify)
export const PRIVACY_MASK = '••••••'

export function AmountText({
  amount,
  currency,
  tone = 'plain',
  split = false,
  allowPrivacy = true,
  className = '',
  numberClassName = '',
}: {
  amount: number
  currency: string
  tone?: AmountTone
  split?: boolean
  /** Set false only for public market rates (such as scraped gold price tables). */
  allowPrivacy?: boolean
  className?: string
  numberClassName?: string
}) {
  const { m, intlLocale } = useI18n()
  const { privacyMode } = useDeviceSettings()

  if (allowPrivacy && privacyMode) {
    return (
      <span
        data-masked="true"
        data-sign="masked"
        aria-label={m.privacy.maskedLabel}
        className={`whitespace-nowrap text-muted-foreground ${className}`}
      >
        {PRIVACY_MASK}
      </span>
    )
  }
  // existing formatting unchanged
```

   Notice that when `allowPrivacy && privacyMode`, `AmountText` intentionally drops `className` ink conflicts only via callers (like `CurrencyCards`) or renders cleanly without `+` / `−` signs and without `text-income` / `text-expense`, so onlookers cannot tell whether a balance or net total is positive or negative.

3. **Global toggle in `ScreenHeader` (`src/features/shell/ScreenHeader.tsx`).** Place a compact icon button (`variant="ghost"`, `size="icon-sm"`, `Eye` when visible, `EyeOff` with subtle `text-primary` highlight when masked) inside the right-side toolbar of `ScreenHeader`, always rendered alongside `rightSlot` (and before the mobile `SyncIndicator` fallback) so every screen has 1-tap access without duplicating toggle logic per page:

```tsx
// src/features/shell/ScreenHeader.tsx (inside right-side div)
<Button
  type="button"
  variant="ghost"
  size="icon-sm"
  className={cn('size-7', privacyMode ? 'text-primary' : 'text-muted-foreground hover:text-foreground')}
  aria-label={privacyMode ? m.privacy.showAmounts : m.privacy.hideAmounts}
  aria-pressed={privacyMode}
  onClick={() => deviceSettings.update({ privacyMode: !privacyMode })}
>
  {privacyMode ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
</Button>
```

4. **Non-`AmountText` surfaces.**
   - `MonthlyBarChart.tsx`: read `const { privacyMode } = useDeviceSettings()`. Set `const money = (value: number) => (privacyMode ? PRIVACY_MASK : formatAmount(value, currency, intlLocale))`, and neutralize the hover readout's `text-income` / `text-expense` classes when `privacyMode` is `true` (bars keep relative visual height or neutral bars while all numeric scale/tooltip/aria values read `••••••`).
   - `WalletCard.tsx`: render the `Below zero` badge only when `balance < 0 && !privacyMode`.
   - `SideNav.tsx`: in `SidebarWallets`, replace `balance < 0 ? 'bg-expense' : 'bg-income'` with `privacyMode ? 'bg-muted-foreground/40' : ...`, and hide the collapsed monogram red dot when `privacyMode` is `true`.
   - `CurrencyCards.tsx`: pass `className={privacyMode ? undefined : ...}` so `text-income`/`text-expense` never leaks through `AmountText`'s `className` prop.

## Tests

Run `npm test` and `npm run typecheck`.

| File | Interface under test | Setup → action → expected |
|---|---|---|
| `src/lib/settings/device-settings.test.ts` | `deviceSettings` | Defaults `privacyMode: false`; `update({ privacyMode: true })` persists to `localStorage`; corrupt/non-boolean stored value falls back to `false`. |
| `src/features/money/AmountText.test.tsx` | `AmountText` | With `privacyMode: false`, renders formatted signed currency and `data-sign`. With `privacyMode: true`, renders `••••••`, `data-masked="true"`, `data-sign="masked"`, no `+`/`−` sign, and `aria-label` matches `m.privacy.maskedLabel`. With `allowPrivacy={false}`, still renders real amount even when `privacyMode: true`. |
| `src/features/shell/AppShell.test.tsx` | `ScreenHeader` privacy button | Clicking the eye button toggles `aria-pressed` and updates `deviceSettings.get().privacyMode` across screens. |
| `src/features/home/HomeScreen.test.tsx` | `HomeScreen`, `WalletCard` | With a negative-balance wallet and `privacyMode: true`, neither the Rp digits nor the `Below zero` badge appear, while wallet names and recent entry descriptions remain visible. |
| `src/features/summary/MonthlyBarChart.test.tsx` | `MonthlyBarChart` | With `privacyMode: true`, SVG `aria-label`, scale label, hover readout, and sr-only table show `••••••` instead of monetary digits. |

## Done when

- **DW1:** `DeviceSettings.privacyMode` persists per device in `localStorage` and is excluded from Drive sync and backups.
- **DW2:** Every authenticated screen displays the eye toggle in `ScreenHeader` and updates immediately on click.
- **DW3:** Turning Privacy mode on masks all monetary values in Home, Wallets, Sidebar, Wallet Ledger, History, and Summary (including the 6-month chart) and neutralizes negative-balance / net sign colors, while keeping structure, descriptions, and `allowPrivacy={false}` public market rates visible.
- **DW4:** `npm test` and `npm run typecheck` pass.
