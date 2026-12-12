# 07 · Wallets and the Home screen

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** the person can manage wallets and see their balances:
- create a wallet with a name and any ISO currency (IDR by default)
- rename it
- archive and unarchive it
- delete it, but only while it has no entries

The currency picker is locked once the wallet has entries. Home shows **one total per currency** across active wallets, plus a card per wallet with its balance; negative balances show in the expense colour. Tablets show the wallet list and the selected wallet side by side.

**Prerequisites:** [06](06-google-sign-in.md) (the signed-in `_app` layout with `LedgerProvider`).

**Ends when:** wallets can be created and managed through the UI, and Home and the Wallets screens show live balances. A new wallet shows a zero balance until entries arrive in step 08.

## Starting point

- `src/routes/_app/index.tsx` and `src/routes/_app/wallets/index.tsx` are placeholders from step 03.
- `LedgerRepo` (step 05) has `createWallet`, `updateWallet` (throws `CurrencyLockedError`) and `deleteWallet` (throws `WalletHasEntriesError`). The hooks `useWallets({ includeArchived })`, `useWallet(id)` and `useAllEntries()` come from `src/lib/db/hooks.ts`.
- `walletBalances` and `totalsByCurrency` come from `src/lib/ledger/balance.ts`, and `formatAmount` from `src/lib/money/money.ts` (step 04).
- `useI18n()` (step 03) returns `{ m, intlLocale }`.
- The component specs for WalletCard, CurrencyPicker, AmountText, Sheet and Dialog are in `docs/design/DESIGN.md`.

Files:

| Path | Change |
|---|---|
| `src/features/money/AmountText.tsx` | **new**: formatted amount with `data-sign="negative" \| "positive" \| "zero"` and an optional `tone` (`income` / `expense` / `balance`) |
| `src/features/wallets/CurrencyPicker.tsx` | **new**: a searchable list of ISO currencies |
| `src/features/wallets/WalletForm.tsx` | **new**: name and currency, used for both create and edit |
| `src/features/wallets/WalletList.tsx` | **new**: active list plus a collapsible "Archived (n)" section |
| `src/features/wallets/WalletDetail.tsx` | **new**: balance and actions; step 08 adds the entry list |
| `src/features/home/HomeScreen.tsx`, `TotalsStrip.tsx`, `WalletCard.tsx` | **new** |
| `src/routes/_app/wallets.tsx` | **new**: layout (list column on tablet + `<Outlet />`) |
| `src/routes/_app/wallets/index.tsx` | **modify**: list on phone, "Select a wallet" hint on tablet |
| `src/routes/_app/wallets/$walletId.tsx` | **new** |
| `src/routes/_app/index.tsx` | **modify**: renders `HomeScreen` |
| `src/lib/i18n/messages.{en,id}.ts` | **modify**: `wallets` and `home` sections |
| `src/test/render-app.tsx` | **new**: test helper that mounts screens with every provider |

## Design

1. **Test and app provider helper.** Later steps reuse this helper. It creates a fresh `LedgerDb` (with a random name), a `LedgerRepo` with a fixed clock, fake services and a stored session. Then it renders the UI through `renderWithRouter` with `ServicesProvider`, `SessionProvider` and `LedgerProvider value={{ db, repo }}` as the wrapper.

```tsx
// src/test/render-app.tsx (new)
export async function renderApp(ui: ReactElement, opts?: { path?: string; url?: string; extraPaths?: string[]; language?: Language; seed?: (repo: LedgerRepo) => Promise<void> }):
  Promise<{ db: LedgerDb; repo: LedgerRepo; services: AppServices; router: AnyRouter } & RenderResult>
```

2. **Currency picker.**
   - The options come from `Intl.supportedValuesOf('currency')`. Labels use `new Intl.DisplayNames([intlLocale], { type: 'currency' }).of(code)`, giving e.g. "Indonesian Rupiah" in English and "Rupiah Indonesia" in Indonesian.
   - IDR, USD, SGD, EUR, MYR and JPY are pinned at the top. The rest follow alphabetically.
   - The search matches the code or the label, ignoring case and accents. Accents are removed by normalizing to `NFD` and stripping combining marks.
   - When `locked` is set, the picker is read-only and shows "Currency can't change after the first entry" (`m.wallets.currencyLocked`).

```tsx
// src/features/wallets/CurrencyPicker.tsx (new)
export function CurrencyPicker(props: { value: string; onChange: (code: string) => void; locked?: boolean }): JSX.Element
```

3. **Wallet form.**
   - Name: 1–60 characters, trimmed. The currency defaults to `'IDR'`.
   - The form uses `@tanstack/react-form` (already a dependency) with `walletInputSchema` (step 04) as the submit validator.
   - On submit it calls `repo.createWallet` or `repo.updateWallet`.
   - In edit mode, `locked` is `true` when the wallet has any non-deleted entry. Use `useEntries(walletId)` and check `length > 0`.
   - If `CurrencyLockedError` still reaches the form (a race with sync), show the same lock message.

4. **Balances.** Every screen computes balances once from live data:

```tsx
// src/features/home/HomeScreen.tsx (new) — shape of the data flow
const wallets = useWallets()                    // active only
const entries = useAllEntries()
const balances = useMemo(() => walletBalances(entries ?? []), [entries])
const totals = useMemo(() => totalsByCurrency(wallets ?? [], balances), [wallets, balances])
// render <TotalsStrip totals={totals} /> then wallets.map(w => <WalletCard wallet={w} balance={balances.get(w.id) ?? 0} />)
```

   - `TotalsStrip` renders one `AmountText` per currency, e.g. `Rp 12.500.000 · US$340` in Indonesian. Exchange rates are never applied.
   - With no wallets, Home shows the empty state "Create your first wallet", with a button that opens the wallet form.
   - Archived wallets never appear on Home, and their balances are excluded from the totals.

5. **Wallet list and detail.**
   - `WalletList` shows the active wallets sorted by name, each with its balance. Below them is an "Archived (n)" section that is collapsed by default.
   - `WalletDetail` shows the name, currency, balance (with `AmountText tone="balance"`; negative balances use `--color-expense`) and four actions:

   | Action | Behaviour |
   |---|---|
   | Edit | opens `WalletForm` in a Sheet |
   | Archive / Unarchive | `updateWallet(id, { archived })` |
   | Delete | Enabled only when the wallet has no entries; asks for confirmation and then calls `deleteWallet`. When disabled, it shows the hint "Wallets with entries can be archived instead." |

   - Tablet layout (`md:`): `wallets.tsx` renders `<aside className="hidden md:block"><WalletList /></aside><Outlet />`. The phone index route renders the list itself (`md:hidden`), and on tablets it shows "Select a wallet".
   - A `$walletId` that doesn't exist or is deleted shows a not-found message with a link back to Wallets.

## Tests

All tests use `renderApp` and the real `LedgerRepo` over `fake-indexeddb`.

| File | Setup → action → expected |
|---|---|
| `src/features/wallets/CurrencyPicker.test.tsx` (**new**) | (a) English: type "dollar" → "US Dollar (USD)" is listed. (b) Indonesian: type "rupiah" → IDR is listed. (c) Select SGD → `onChange('SGD')`. (d) `locked` → no options can be chosen and the lock message is shown. |
| `src/features/wallets/WalletForm.test.tsx` (**new**) | (a) Submit with the name "Catering" and the default currency → `repo.snapshot()` holds one wallet with currency `IDR`. (b) Empty name → a validation message and nothing saved. (c) Edit a wallet that has an entry (seeded with `repo.addEntry`) → the currency picker is locked. |
| `src/features/wallets/WalletDetail.test.tsx` (**new**) | (a) Seed a wallet with an expense larger than its income → the balance has `data-sign="negative"`. (b) Delete is disabled with the archive hint. (c) Archive → the wallet appears under "Archived (1)" in `WalletList`. Unarchive → it returns to the list. (d) An empty wallet → Delete + confirm → it is gone from the list. |
| `src/features/home/HomeScreen.test.tsx` (**new**) | (a) No wallets → the empty-state call to action. (b) IDR wallets with balances 1.000.000 and 250.000, a USD wallet with 12.50, and an archived IDR wallet with 999 → `TotalsStrip` shows exactly two totals, `IDR 1,250,000` and `$12.50` in English (normalize NBSPs). (c) Language `id` → `Rp 1.250.000`. |

```bash
npm test
```

**Manual checks** (`npm run dev`, signed in):
1. Create "Personal" (IDR) and "Savings USD" (USD). Home shows `Rp 0` and `US$0` (Indonesian) or `IDR 0` and `$0` (English).
2. At 1024×768, Wallets shows the list on the left and the selected wallet on the right. At 390×844 they are separate screens.

## Done when

1. Wallets can be created with any ISO currency (IDR by default), renamed, archived, unarchived, and deleted only while empty.
2. A wallet's currency can't be changed once it has an entry. Both the UI and the repository refuse.
3. Home shows one total per currency across active wallets with no conversion, and a card with the balance for each active wallet. Archived wallets are excluded.
4. Negative balances are shown in the expense colour and are never blocked.
5. The tablet split works, and all labels exist in English and Indonesian.
6. `npm test` and `npm run typecheck` pass.
