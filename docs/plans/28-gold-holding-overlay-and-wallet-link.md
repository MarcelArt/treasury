# 28 · Add/Edit Gold holding overlay with backdating, optional wallet linking and Undo delete

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** People can add, edit, and delete (with Undo toast) **gold holdings** inside a responsive `Dialog` (`>= 768px`) or bottom `Drawer` (`< 768px`). The form supports Antam/UBS brand selection, standard denomination quick-picks plus custom gram weights, `DecimalAmountInput` for `buyPrice` (IDR), backdatable `purchasedAt` defaulting to current time and rejecting future timestamps, optional `note`, and an optional active IDR wallet selector (standalone by default) that creates, syncs, unlinks, and restores the linked wallet expense entry — plus a compact gold indicator badge on linked expense rows inside `/wallets/$walletId`.

**Prerequisites:** [20](20-wallet-scoped-entry-overlays.md) (`DecimalAmountInput`, `OccurredAtField`, `Dialog`/`Drawer` overlay pattern), [21](21-wallet-accounting-ledger-screen.md) (`WalletDetail`, `WalletLedgerTable`, `WalletLedgerMobileList`), [25](25-gold-storage-sync-backup-and-price-cache.md) (`LedgerRepo` gold methods, `useLinkedGoldHoldingsByEntryId`), [27](27-shell-nav-gold-screen-and-home-card.md) (`GoldScreen`, `GoldHoldingsList`).

**Ends when:** Adding, backdating, editing, linking/unlinking to an active IDR wallet, and deleting with Undo all work end-to-end on `/gold`, linked expenses show a gold badge in the wallet ledger, and `npm test` and `npm run typecheck` pass.

## Starting point

- `src/features/entries/DecimalAmountInput.tsx` provides the compact `InputGroup` decimal amount field (`inputMode="decimal"`).
- `src/features/entries/OccurredAtField.tsx` provides the compact `"Now"` + `"Change time"` → `<Input type="datetime-local">` control (currently accepts any date/time with no `max` bound).
- `src/features/entries/EntryOverlay.tsx` establishes the `useIsTablet()` → `Dialog` (`>= 768px`) / `Drawer` (`< 768px`) overlay pattern and Undo toast wiring (`UNDO_DELETE_MS`).
- `src/features/gold/GoldScreen.tsx` (step 27) renders the `+ Add gold` button and per-holding `Edit` / `Delete` actions.
- `src/features/wallets/WalletDetail.tsx`, `WalletLedgerTable.tsx`, and `WalletLedgerMobileList.tsx` render wallet ledger rows with transfer badges; they do not yet show a badge for entries linked to a gold holding.

Files to create or modify:

| Path | Change |
|---|---|
| `src/features/entries/OccurredAtField.tsx` | **modify**: add optional `maxIso?: string` prop passing `max={toLocalInputValue(maxIso)}` to `<Input type="datetime-local">` and optional `invalid?: boolean` / `describedBy?: string` props (existing entry callers unaffected) |
| `src/features/gold/GoldHoldingForm.tsx`, `GoldHoldingForm.test.tsx` | **new**: `FieldGroup` + `Field` form for Add and Edit gold holding (Brand `ToggleGroup`, denomination quick-pick chips + custom weight input, `DecimalAmountInput` in IDR, `OccurredAtField` with `maxIso` set to now, optional `note`, optional active IDR wallet `Select`, footer with Delete/Cancel/Save) |
| `src/features/gold/GoldHoldingOverlay.tsx`, `GoldHoldingOverlay.test.tsx` | **new**: `AddGoldHoldingOverlay` and `EditGoldHoldingOverlay` mounting `Dialog` on `>= 768px` and bottom `Drawer` on `< 768px`, plus delete confirmation & Undo toast restoring holding + linked entry together |
| `src/features/gold/GoldScreen.tsx`, `GoldScreen.test.tsx` | **modify**: wire `+ Add gold`, empty-state CTA, row `Edit`, and row `Delete` (with Undo toast) to `AddGoldHoldingOverlay`, `EditGoldHoldingOverlay`, and `repo.deleteGoldHolding` |
| `src/features/wallets/WalletDetail.tsx`, `WalletLedgerTable.tsx`, `WalletLedgerMobileList.tsx`, `WalletDetail.test.tsx` | **modify**: read `useLinkedGoldHoldingsByEntryId()` in `WalletDetail`, pass it to table and mobile list, and render a compact gold badge (e.g. `Coins` icon + `Antam 5g`) on linked expense entries |

## Design

1. **Backdate-bounded `OccurredAtField` (`src/features/entries/OccurredAtField.tsx`).** Keep existing behavior unchanged when `maxIso` is omitted (so plain cash-flow entries keep unrestricted `occurredAt`). When `maxIso` is passed, bind `max={toLocalInputValue(maxIso)}` on `<Input type="datetime-local">` and forward `aria-invalid` / `aria-describedby` so browsers restrict future dates natively and validation errors announce cleanly.

2. **Add & Edit form (`src/features/gold/GoldHoldingForm.tsx`).**

```tsx
// src/features/gold/GoldHoldingForm.tsx (new — contract)
export interface GoldHoldingFormProps {
  /** Undefined in add mode; existing holding in edit mode. */
  holding?: GoldHolding
  /** Current linked entry's walletId (if holding is linked and the entry is still live). */
  linkedWalletId?: string | null
  /** Active IDR wallets available for optional linking (plus the currently linked wallet even if archived). */
  idrWallets: readonly Wallet[]
  onDone: () => void
  onCancel: () => void
  onDelete?: () => Promise<void>
}
```

   - **Brand:** `ToggleGroup` (`type="single"`) with `Antam` and `UBS` (`'antam'` default on Add).
   - **Weight (grams):** Compact wrap row of quick-pick denomination buttons (`STANDARD_GOLD_WEIGHTS`: `0.1`, `0.25`, `0.5`, `1`, `2`, `3`, `5`, `10`, `25`, `50`, `100`) — tapping one fills the weight input — above a compact `InputGroup` (`inputMode="decimal"`, suffix `g`) so custom weights (e.g., `1.5`, `7.5`) work too. Accept both `.` and `,` decimal separators cleanly and validate `> 0` with at most 4 decimal places.
   - **Buy price (IDR):** Reuse `<DecimalAmountInput currency="IDR" ... />` parsed with `parseAmount(text, intlLocale)` into hundredths (ADR-0003).
   - **Purchased at:** Reuse `<OccurredAtField value={purchasedAt} onChange={setPurchasedAt} maxIso={nowIsoStr} alwaysOpen={Boolean(holding)} ... />`. In add mode `purchasedAt` starts `undefined` (displaying `"Now"`, stamped with `clock()` on submit) and lets the user click `"Change time"` to backdate to any past date & time. Before calling `repo`, check `if (purchasedAt && isPurchasedAtInFuture(purchasedAt, now()))` and show inline error `m.gold.futureTimeError` without closing.
   - **Note (optional):** Compact `<Input maxLength={200} placeholder={m.gold.notePlaceholder} />`.
   - **Optional IDR wallet link:** Compact `<Select>` defaulting to `'__standalone__'` (`m.gold.standaloneOption`) in add mode, or the linked wallet's id in edit mode. Lists active wallets where `w.currency === 'IDR'`. When no active IDR wallets exist, show a muted hint (`m.gold.noIdrWallets`) while keeping standalone save enabled. Pass `linkedDescription: m.gold.goldPurchaseDescription(brandLabel, weightKey, note)` so the linked wallet expense has a readable localized description.

3. **Overlay & Undo delete (`src/features/gold/GoldHoldingOverlay.tsx`).**
   - `AddGoldHoldingOverlay({ open, onOpenChange })` and `EditGoldHoldingOverlay({ holdingId, open, onOpenChange })` mirror `EntryOverlay.tsx`: `Dialog` (`max-w-[460px]`) when `useIsTablet()` is `true`, bottom `Drawer` with safe-area padding on phones.
   - Deleting a holding (from either the row action or inside `EditGoldHoldingOverlay`) calls `const { undo } = await repo.deleteGoldHolding(holding.id)`, closes the overlay, and triggers `toast.show({ message: m.gold.deletedToast, action: { label: m.toast.undo, onAction: () => void undo() }, durationMs: UNDO_DELETE_MS })`. If the holding had a linked wallet expense, both are deleted and both return on Undo.

4. **Wallet ledger gold badge (`WalletDetail.tsx`, `WalletLedgerTable.tsx`, `WalletLedgerMobileList.tsx`).**
   - `WalletDetail` calls `const linkedGold = useLinkedGoldHoldingsByEntryId()` and passes `linkedGoldByEntryId={linkedGold ?? new Map()}` to both `WalletLedgerTable` and `WalletLedgerMobileList`.
   - When `linkedGoldByEntryId.get(entry.id)` exists, display a compact secondary badge (`<Badge variant="outline">`) with a small `Coins` icon and `${brandLabel} ${formatWeightKey(holding.weightGrams)}g` next to the description/transfer metadata. Clicking the row still opens `EditEntryOverlay` as usual (and deleting that entry from the wallet safely unlinks the holding per step 25).

## Tests

Run `npm test` and `npm run typecheck`.

| File | Interface under test | Setup → action → expected |
|---|---|---|
| `src/features/gold/GoldHoldingForm.test.tsx` | `GoldHoldingForm` | Default add state has `Antam`, `"Now"`, and `Standalone` selected. Tapping `5` quick-pick fills `5`, entering `7500000` buy price, submitting calls `repo.addGoldHolding` with `weightGrams: 5`, `buyPrice: 750_000_000`, `walletId: undefined`. Changing time to a future timestamp shows inline future-date error and blocks submit. Backdating to a past timestamp submits that exact ISO `purchasedAt`. Selecting an active IDR wallet creates both the holding and the linked IDR expense; USD and archived wallets do not appear in the picker. |
| `src/features/gold/GoldHoldingOverlay.test.tsx` | `AddGoldHoldingOverlay`, `EditGoldHoldingOverlay` | Desktop (`useIsTablet() = true`) renders `Dialog`; Phone renders `Drawer`. Editing a linked holding's `buyPrice` updates both holding and wallet entry; switching wallet selector to `Standalone` unlinks while keeping the entry; clicking Delete closes overlay, tombstones holding + linked entry, and clicking Undo toast restores both. |
| `src/features/wallets/WalletDetail.test.tsx` | `WalletDetail`, `WalletLedgerTable` | An IDR wallet containing an entry linked to a `5g Antam` gold holding renders the gold badge (`Antam 5g`) on that row; deleting the entry from the wallet removes the entry and unlinks the gold holding without deleting the holding. |

**Manual check:** On `/gold`, add a backdated `5g Antam` holding linked to an IDR wallet; navigate to `/wallets/$walletId` and confirm the linked expense row appears at the backdated timestamp with the `Antam 5g` badge; edit the holding's buy price on `/gold` and confirm the wallet expense updates; delete the holding and click `Undo` in the toast to verify both return.

## Done when

- **DW1:** Add/Edit gold holding opens in a compact `Dialog` on Tablet/Desktop and bottom `Drawer` on Phone, with Antam/UBS brand toggle, denomination quick-picks + custom weight, `DecimalAmountInput`, backdatable `purchasedAt` defaulting to current time and rejecting future timestamps, and optional `note`.
- **DW2:** New holdings default to standalone; choosing an active IDR wallet creates and maintains a linked wallet expense across edits, unlinks, and Undo deletes.
- **DW3:** Linked expense rows display a gold badge in `/wallets/$walletId`, and deleting them from the wallet unlinks the gold holding cleanly.
- **DW4:** `npm test` and `npm run typecheck` pass.
