# 08 · Entries: record, edit, delete with undo

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** the person can record an **income** or **expense** from the **+** button. The form takes:
- an amount, typed with the locale's separators
- a required description
- a wallet (defaults to the last one used)
- any number of tags, with autocomplete
- an occurred-at time (defaults to now, and can be changed)

Entries can be edited and deleted at any time. A delete shows an **Undo** toast. Home lists recent entries, and wallet detail lists that wallet's entries.

**Prerequisites:** [07](07-wallets.md).

**Ends when:** the **+** button works end to end and balances update as soon as you save. Transfers are step 09.

## Starting point

- `src/features/shell/Fab.tsx` (step 03) is hidden behind `SHOW_FAB = false`. Remove the flag.
- `LedgerRepo.addEntry / updateEntry / deleteEntry` returns `{ undo }`. The hooks `useEntry`, `useEntries(walletId)`, `useAllEntries`, `useTags` and `useWallets` come from step 05.
- `parseAmount`, `formatAmountForInput` and `formatAmount` come from step 04. `normalizeTag` comes from `src/lib/ledger/tags.ts`.
- `deviceSettings.lastWalletId` (step 03) stores the last-used wallet.
- `WalletDetail` (step 07) has a slot where the entry list goes. `HomeScreen` (step 07) has no recent entries yet.
- `@tanstack/react-form` is installed, and `entryInputSchema` is in `src/lib/ledger/schema.ts`.

Files:

| Path | Change |
|---|---|
| `src/features/entries/AmountInput.tsx` | **new** |
| `src/features/entries/TagInput.tsx` | **new**: chips with autocomplete |
| `src/features/entries/OccurredAtField.tsx`, `occurred-at.ts` | **new**: "Now" / "Change time" and conversion helpers |
| `src/features/entries/WalletSelect.tsx` | **new**: active wallets only, with an optional `currency` filter (used by step 09) |
| `src/features/entries/EntryForm.tsx` | **new**: income/expense form, for both add and edit |
| `src/features/entries/NewEntryScreen.tsx`, `EditEntryScreen.tsx` | **new**: screens rendered by the two routes (props, no route imports) |
| `src/features/entries/EntryList.tsx`, `EntryRow.tsx` | **new**: entries grouped by day |
| `src/features/feedback/toast-store.ts`, `Toaster.tsx` | **new** |
| `src/routes/_app/entries/new.tsx` | **new**: `validateSearch` for `{ kind, walletId }` |
| `src/routes/_app/entries/$entryId.tsx` | **new**: edit and delete |
| `src/features/shell/AppShell.tsx`, `Fab.tsx` | **modify**: mount `<Toaster />`, enable the FAB |
| `src/features/home/HomeScreen.tsx`, `src/features/wallets/WalletDetail.tsx` | **modify**: add the entry lists |
| `vitest.config.ts` | **modify**: `test.env = { TZ: 'Asia/Jakarta' }` for deterministic local-time tests |
| `src/lib/i18n/messages.{en,id}.ts` | **modify**: `entries` and `toast` sections |

## Design

1. **Route and search parameters.** Zod v4 schemas plug straight into `validateSearch`. Use `.catch()`; the old zod adapter isn't needed (see `node_modules/@tanstack/router-core/skills/router-core/search-params/SKILL.md`).

```tsx
// src/routes/_app/entries/new.tsx (new)
const newEntrySearch = z.object({
  kind: z.enum(['expense', 'income']).catch('expense'),   // step 09 adds 'transfer'
  walletId: z.string().optional().catch(undefined),
})
export const Route = createFileRoute('/_app/entries/new')({
  validateSearch: newEntrySearch,
  component: function NewEntryPage() {
    const { kind, walletId } = Route.useSearch()
    const navigate = Route.useNavigate()
    return <NewEntryScreen kind={kind} walletId={walletId}
      onKindChange={(k) => navigate({ search: (s) => ({ ...s, kind: k }), replace: true })} />
  },
})
// src/features/entries/NewEntryScreen.tsx (new) — renders the kind switch + EntryForm (step 09 adds TransferForm)
// src/features/entries/EditEntryScreen.tsx (new) — props { id: string }; $entryId.tsx passes Route.useParams().entryId
```

2. **Amount input.**
   - It is a text field (`inputMode="decimal"`, `autoComplete="off"`), focused automatically, with the wallet's currency symbol shown next to it.
   - It keeps the raw text and calls `onChange(parseAmount(text, intlLocale))`, which gives hundredths or `null`.
   - The error "Enter an amount greater than 0" appears after blur or submit while the value is `null`.

```tsx
export function AmountInput(props: { value: number | null; onChange: (hundredths: number | null) => void; currency: string; initialText?: string }): JSX.Element
```

3. **Tag input.**
   - Enter, comma or Tab turns the typed text into a chip via `normalizeTag`. Invalid or duplicate text is ignored, and Backspace in an empty field removes the last chip.
   - Suggestions come from `useTags()`, matching by prefix first and then substring, at most 6, excluding chips already added.
   - It uses `role="combobox"` with `aria-expanded`, and suggestions are `role="option"`.

4. **Occurred at.**
   - On a new entry the field shows "Now". Pressing "Change time" reveals `<input type="datetime-local">`, prefilled with the current local time.
   - If the time is never changed, `occurredAt` is left `undefined` so the repository stamps the save moment ([CONTEXT.md](../../CONTEXT.md) "Occurred at").
   - When editing, the stored time is always shown.

```ts
// src/features/entries/occurred-at.ts (new)
export function toLocalInputValue(iso: string): string           // '2026-12-12T03:04:00.000Z' (TZ=Asia/Jakarta) → '2026-12-12T10:04'
export function fromLocalInputValue(value: string): string | null // '2026-12-12T10:04' → '2026-12-12T03:04:00.000Z'; '' → null
```

5. **Entry form.** These are the fields, in the order shown:

   | Field | Behaviour |
   |---|---|
   | Kind | Expense / Income segmented control (step 09 adds Transfer) |
   | Amount | `AmountInput` |
   | Description | required, 1–200 characters, with a counter after 180 |
   | Wallet | `WalletSelect`, active wallets only. The default is `search.walletId`, else `lastWalletId` if it is still active, else the first active wallet. With no wallets, show "Create a wallet first" and a link to `/wallets`. |
   | Tags | `TagInput` |
   | Time | `OccurredAtField` |

```ts
// submit handler inside EntryForm (add mode)
const entry = await repo.addEntry({ kind, walletId, amount, description, tags, occurredAt })
deviceSettings.update({ lastWalletId: walletId })
toast.show({ message: m.entries.saved })
navigateBack()   // router.history.canGoBack() ? router.history.back() : navigate({ to: '/' })
```

   - **Edit mode** (`/entries/$entryId`): prefill the form from `useEntry(id)`, with the amount text from `formatAmountForInput`. Saving calls `repo.updateEntry`.
   - The wallet can change in edit mode only to a wallet with the same currency, because the amount means a currency. `WalletSelect currency={entry's wallet currency}` enforces this.
   - A missing or deleted id shows a not-found message.
   - Step 09 routes entries that have a `transferId` to the transfer editor. Until then, show them read-only.

6. **Delete with undo.** The edit screen has a Delete button. It needs no confirmation, because undo exists:

```ts
const { undo } = await repo.deleteEntry(id)
toast.show({ message: m.entries.deleted, action: { label: m.toast.undo, onAction: undo }, durationMs: 6000 })
navigateBack()
```

   `toast-store.ts` is an external store. Each toast is `{ id, message, action?, durationMs }`, and showing a new one replaces the current one. `Toaster` renders it in `aria-live="polite"` and keeps it above the bottom navigation and the FAB.

7. **Lists.**
   - `EntryList({ entries, wallets, showWallet })` groups entries by local day, newest first. Each day header uses `Intl.DateTimeFormat(intlLocale, { dateStyle: 'full' })`.
   - `EntryRow` shows the description, the wallet name (when `showWallet`), tag chips, the time, and the amount: income gets a "+" in the income colour, expense a "−" in the expense colour.
   - Rows with a `transferId` get a ⇄ marker (`aria-label={m.entries.transfer}`).
   - Tapping a row opens `/entries/$entryId`.
   - Home shows the 10 most recent entries with "See all" linking to `/history` (step 10). Wallet detail shows that wallet's entries.

## Tests

| File | Setup → action → expected |
|---|---|
| `src/features/entries/occurred-at.test.ts` (**new**) | With TZ=Asia/Jakarta, both examples above, plus a round trip `fromLocalInputValue(toLocalInputValue(iso))`, which matches the original to the minute. |
| `src/features/entries/AmountInput.test.tsx` (**new**) | Indonesian: type `1.250.000,5` → last `onChange(125000050)`. Type `abc` and blur → the error text is shown and `onChange(null)`. English: `12.50` → 1250. |
| `src/features/entries/TagInput.test.tsx` (**new**) | Type `Food` then Enter → chip `food`. Type `food` again → no duplicate. Existing tags `pasar`, `parkir`: type `pa` → two options; press ArrowDown then Enter → the chip is added. Backspace in an empty field → the last chip is removed. |
| `src/features/entries/EntryForm.test.tsx` (**new**; `renderApp(<NewEntryScreen kind="expense" onKindChange={vi.fn()} />)`, two IDR wallets, `lastWalletId` = the second) | (a) The default wallet is the second one. (b) Type amount `50.000`, description `Belanja pasar`, tag `pasar`, then Save → the snapshot has one expense with `amount 5000000`, `tags ['pasar']`, `occurredAt` = the repo clock value, and the second wallet; `lastWalletId` is unchanged. (c) Choose the first wallet, change the time to `2026-12-01T08:30`, and save → `occurredAt === '2026-12-01T01:30:00.000Z'` and `lastWalletId` = the first wallet. (d) Empty description → an error and nothing is saved. (e) An archived wallet is not offered. (f) No wallets → the "Create a wallet first" link. |
| `src/features/entries/EditEntry.test.tsx` (**new**; seeded expense, `renderApp(<EditEntryScreen id={expense.id} />)`) | (a) The fields are prefilled with Indonesian amount text `50000`. Change the description and save → the row has the new description and a later `updatedAt`. (b) Delete → a toast with Undo, and the entry no longer appears in `useAllEntries`. Click Undo → it is back. (c) A wallet select in edit mode offers only wallets with the same currency. |
| `src/features/home/HomeScreen.test.tsx` (**modify**) | 12 entries are seeded → 10 rows are shown, newest first, with a "See all" link. After adding an income of 100 through the repo, the totals update (a live query). |

```bash
npm test
```

**Manual check** (`npm run dev`, phone size): tap **+**, type `25.000`, type `Kopi`, add the tag `jajan`, and Save. The app returns to Home, the wallet balance drops by `Rp 25.000`, and the entry is on top. Open it, Delete, then tap Undo; the entry comes back.

## Done when

1. Income and expense entries can be added, edited and deleted. A description is required, the amount must be positive, and tags are lowercase, can be several, and autocomplete.
2. Occurred-at defaults to the moment of saving and can be set to any local date and time.
3. The wallet defaults to the last one used, and archived wallets are not offered.
4. Every delete can be undone from a toast. The entry and balance come back unchanged.
5. Home shows the 10 most recent entries, and wallet detail shows its own entries. Balances update live.
6. `npm test` and `npm run typecheck` pass.
