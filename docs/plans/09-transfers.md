# 09 · Transfers between wallets

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** the add form gains a third kind, **Transfer**. A transfer moves money from one wallet to another wallet with the **same currency**. It is saved as an expense in the source and an income in the destination, linked by `transferId` ([ADR-0004](../adr/0004-transfers-as-linked-entry-pairs.md)). Opening either half edits the pair, and deleting either half deletes both (with Undo). Lists mark transfer rows with ⇄ and name the other wallet.

**Prerequisites:** [08](08-entries.md).

**Ends when:** transfers can be created, edited, deleted and restored from the UI, and wallets with a different currency can never be chosen as the destination.

## Starting point

- `LedgerRepo.addTransfer / updateTransfer / deleteEntry` (step 05) already keep the two halves together and throw `TransferCurrencyMismatchError` for mixed currencies. `useTransferPair(transferId)` returns `{ expense, income }`.
- The `src/routes/_app/entries/new.tsx` search schema has `kind: z.enum(['expense','income'])`.
- `EditEntryScreen` (`src/features/entries/EditEntryScreen.tsx`, rendered by `src/routes/_app/entries/$entryId.tsx`) shows entries with a `transferId` read-only (step 08).
- `EntryRow` already draws ⇄ when `transferId` is set.
- `WalletSelect` (step 08) accepts `currency` and `exclude` filters.

Files:

| Path | Change |
|---|---|
| `src/features/transfers/TransferForm.tsx` | **new**: add and edit |
| `src/features/entries/KindSwitch.tsx` | **new**: Expense / Income / Transfer segmented control, used by both forms |
| `src/routes/_app/entries/new.tsx` | **modify**: allow `kind: 'transfer'` in the search schema |
| `src/features/entries/NewEntryScreen.tsx` | **modify**: render `TransferForm` when `kind === 'transfer'` |
| `src/features/entries/EditEntryScreen.tsx` | **modify**: `entry.transferId` → `TransferForm` in edit mode |
| `src/features/entries/EntryRow.tsx` | **modify**: transfer rows show "To ‹wallet›" (on the expense half) or "From ‹wallet›" (on the income half) |
| `src/lib/i18n/messages.{en,id}.ts` | **modify**: `transfers` section |

## Design

1. **Kind switch.** Changing the kind in `NewEntryScreen` calls `onKindChange(kind)`. The route then updates the `kind` search parameter with `replace: true` (step 08 wiring). When switching between forms, carry the typed amount, description and tags over through local state held in `NewEntryPage`.

2. **Transfer form fields:**

   | Field | Behaviour |
   |---|---|
   | From | `WalletSelect`, active wallets only. The default is `search.walletId` or `lastWalletId`. |
   | To | `WalletSelect currency={from.currency} exclude={[from.id]}`. When no other wallet has that currency, show "No other wallet uses ‹IDR›. Create one to transfer." |
   | Amount | `AmountReadout` + `Keypad` from step 08 (`AmountField` in `amountMode="field"`). The readout shows ⇄ as its sign, and its context reads "From → To". |
   | Description | required; defaults to empty |
   | Tags | `TagInput` |
   | Time | `OccurredAtField` |

   If the From wallet changes, clear a To wallet whose currency no longer matches. Do this in an effect keyed on `from.currency`.

```tsx
// submit (add mode)
await repo.addTransfer({ fromWalletId, toWalletId, amount, description, tags, occurredAt })
deviceSettings.update({ lastWalletId: fromWalletId })
toast.show({ message: m.transfers.saved })
navigateBack()
```

3. **Editing a transfer.** `EditEntryScreen` loads the entry. If it has a `transferId`, it renders `<TransferForm mode="edit" transferId=… />`, which prefills from `useTransferPair`: From is the expense half's wallet, To is the income half's wallet. Saving calls `repo.updateTransfer(transferId, patch)`. Delete calls `repo.deleteEntry(entry.id)`, which removes both halves, and shows the usual Undo toast. A transfer can't be turned back into a plain income or expense: in edit mode the kind switch is hidden.

4. **Rows.** `EntryRow` uses the wallet map to find the other half's wallet name via `useTransferPair`. To avoid one query per row, look it up from the `entries` array already in memory: build a `Map<transferId, Entry[]>` once in `EntryList`. It shows `⇄ To Savings` or `⇄ From Personal`. The amount keeps the half's own sign: − in the source, + in the destination.

5. **Totals.** No change: per-wallet balances include both halves, and the all-wallet summary exclusion is already in `monthlySummary` (step 04), which step 11 uses.

## Tests

| File | Setup → action → expected |
|---|---|
| `src/features/transfers/TransferForm.test.tsx` (**new**; `renderApp(<NewEntryScreen kind="transfer" onKindChange={vi.fn()} />)`; wallets `Personal` IDR, `Catering` IDR, `USD Cash` USD) | (a) With From = Personal, the To options are exactly `Catering`. (b) Choose From = USD Cash → the "No other wallet uses USD" message, and Save is disabled. (c) Personal → Catering, amount `200.000`, description `Modal catering` → the snapshot has two entries sharing a `transferId`: an expense of 20000000 in Personal and an income of 20000000 in Catering. Balances: Personal −200.000, Catering +200.000. (d) Same wallet can't be picked as To. |
| `src/features/transfers/EditTransfer.test.tsx` (**new**; seeded transfer; `renderApp(<EditEntryScreen id={pair.income.id} />)`) | (a) Open the income half → the form shows From Personal and To Catering. Press Backspace until the readout is empty, press `1`, `5`, `0`, `000` on the keypad, and save → both halves are 15000000 with equal `updatedAt`. (b) Delete → both halves are tombstoned. Undo → both come back. (c) The kind switch is hidden. |
| `src/features/entries/EntryRow.test.tsx` (**new**) | The expense half renders `⇄` and "To Catering"; the income half renders "From Personal". A normal entry has no ⇄. |

```bash
npm test
```

**Manual check:** create two IDR wallets and one USD wallet. Tap + → Transfer. The USD wallet never appears under To while From is IDR. Save a transfer and open the destination wallet: the entry shows `⇄ From …` and the balance went up by the same amount the source went down.

## Done when

1. A transfer creates a linked expense in the source and income in the destination. Both wallet balances change by the amount, and Home's per-currency total is unchanged.
2. Only different, active wallets with the same currency can be paired. Both the UI and the repository enforce this.
3. Editing or deleting either half changes both, and Undo restores both.
4. Transfer rows are marked ⇄ and name the other wallet.
5. `npm test` and `npm run typecheck` pass.
