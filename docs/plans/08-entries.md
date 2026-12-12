# 08 · Entries: record, edit, delete with undo

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** the person can record an **income** or **expense** from the **+** button. The form takes:
- an amount, typed on the in-app calculator keypad (or a hardware keyboard) and shown with the locale's separators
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
- **Design reference:** [DESIGN.md](../design/DESIGN.md), sections "AmountInput and Keypad", "Add / edit entry screen" and "Keys and buttons". The working prototype is `docs/design/prototype/entry.html`; its states are listed in `docs/design/prototype/index.html`. The approved direction replaced the OS decimal keyboard with an in-app keypad ([direction-approved.md](../design/direction-approved.md)).

Files:

| Path | Change |
|---|---|
| `src/features/entries/keypad-text.ts` | **new**: pure key handling and readout formatting |
| `src/features/entries/AmountReadout.tsx` | **new**: the readout window that shows the typed amount |
| `src/features/entries/Keypad.tsx` | **new**: round-key keypad with the Save key, plus hardware-keyboard input |
| `src/features/entries/AmountField.tsx` | **new**: text-field variant for the tablet detail pane (step 10) |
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
// src/features/entries/EditEntryScreen.tsx (new) — props { id: string; amountMode?: 'keypad' | 'field' }; $entryId.tsx passes Route.useParams().entryId
```

2. **Amount: keypad text, readout and keypad.** The approved design types the amount on an in-app keypad, so the phone's own keyboard never covers the form. The amount is kept as **plain locale text**: digits plus at most one locale decimal character, with no group separators (`"1250000,5"` in `id-ID`, `"1250000.5"` in `en-US`). That is exactly what step 04's `parseAmount` reads and `formatAmountForInput` writes, so the money rules stay in one place.

```ts
// src/features/entries/keypad-text.ts (new) — pure, no React
export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '000' | 'decimal' | 'backspace'
export function decimalChar(intlLocale: string): string                      // ',' for id-ID, '.' for en-US (from formatToParts)
export function applyKey(text: string, key: KeypadKey, decimal: string): string
export function formatTypedAmount(text: string, currency: string, intlLocale: string): string
```

   - **`applyKey` rules:**
     - `'0'` and `'000'` on empty text do nothing, so there are no leading zeros.
     - `'decimal'` on empty text gives `"0" + decimal`. A second decimal is ignored.
     - A digit after two decimals is ignored.
     - `'backspace'` removes the last character.
     - A key that would push the integer part past 12 digits is ignored. `MAX_AMOUNT` is below 10¹² units, see step 04.
   - **`formatTypedAmount`** groups the integer part with `Intl.NumberFormat(intlLocale)` and keeps whatever has been typed after the decimal, including a trailing separator while typing. It adds the currency symbol from `formatToParts`. Examples: `"1250000,5"` in `id-ID` IDR → `Rp 1.250.000,5`; `"12."` in `en-US` USD → `$12.`; `""` in `en-US` IDR → `IDR 0`.

```tsx
// src/features/entries/AmountReadout.tsx (new) — the readout window from DESIGN.md
export function AmountReadout(props: {
  text: string; currency: string; kind: 'expense' | 'income' | 'transfer'
  context: string                 // right side of the label row: wallet name, or "Pribadi → Sewa rumah" (step 09)
  error?: string | null           // replaces the "Amount" label and adds the expense-coloured ring
}): JSX.Element
// <output aria-live="polite" aria-label={m.entries.amount}> sign glyph (− / + / ⇄) + formatTypedAmount(...) + caret
// Font size steps down 40 → 34 → 29 → 25px as the formatted string passes 13 / 16 / 19 characters.

// src/features/entries/Keypad.tsx (new)
export function Keypad(props: { decimal: string; onKey: (key: KeypadKey) => void; saveLabel: string }): JSX.Element
// 4×4 grid: 1 2 3 ⌫ / 4 5 6 / 7 8 9 / 000 0 <decimal>; Save is <button type="submit"> spanning rows 2–4 of column 4.
// Every key is a <button type="button"> with an aria-label ("Backspace", "Decimal separator", digits as text).
// It also listens to window keydown for 0–9, Backspace, ',' and '.' (both mean 'decimal'), but ignores events
// whose target is an <input>, <textarea> or [contenteditable], so typing the description never edits the amount.

// src/features/entries/AmountField.tsx (new) — tablet detail pane only (step 10)
export function AmountField(props: { text: string; onTextChange: (text: string) => void; currency: string; kind: 'expense' | 'income' | 'transfer' }): JSX.Element
// A text input styled as the readout: inputMode="decimal", autoComplete="off".
```

   - **`EntryForm` owns `amountText`** (state). In edit mode it starts as `formatAmountForInput(entry.amount, intlLocale)`.
     - `amount = parseAmount(amountText.replace(/[.,]$/, ''), intlLocale)` gives hundredths or `null`. A trailing separator typed but not yet followed by digits (`"12."`) is ignored, and `"0"` or `"0,"` stays `null` (not positive).
     - With `amountMode="keypad"` (the default), the form renders `AmountReadout`, and `Keypad` with `onKey = (k) => setAmountText((t) => applyKey(t, k, decimalChar(intlLocale)))`.
     - With `amountMode="field"`, it renders `AmountField` instead, with no keypad.
   - **No text input is focused automatically.** On a phone, that would open the OS keyboard over the keypad. The description is the only text the fast path needs. It has `enterKeyHint="done"`, and Enter submits the form.
   - **The error** "Enter an amount greater than 0" appears in the readout after a submit attempt while `amount` is `null`. It clears on the next key.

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

5. **Entry form.** On a phone it is a full-screen calculator with no bottom nav. These are the parts, top to bottom (DESIGN.md "Add / edit entry screen"):

   | Part | Behaviour |
   |---|---|
   | Top bar | × closes (`navigateBack`); the title "Add entry" or "Edit entry"; Delete in edit mode |
   | Amount | `AmountReadout` (or `AmountField` in `amountMode="field"`) |
   | Kind | Expense / Income slide switch (step 09 adds Transfer) |
   | Wallet | `WalletSelect`, active wallets only. The default is `search.walletId`, else `lastWalletId` if it is still active, else the first active wallet. With no wallets, show "Create a wallet first" and a link to `/wallets`. |
   | Tags | `TagInput` |
   | Time | `OccurredAtField` |
   | Description | required, 1–200 characters, with a counter after 180. On phones it is pinned just above the keypad, so amount → description → Save stay in the lower two thirds. |
   | Keypad | `Keypad`, whose tall mustard Save key is the form's submit button. In `amountMode="field"` a normal Save button replaces it. |

   **Tablet** (`md:` and up): the form sits on the left and the keypad on the right, with 72px keys. The side nav stays visible.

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
| `src/features/entries/keypad-text.test.ts` (**new**) | `decimalChar('id-ID')` → `,`, `decimalChar('en-US')` → `.`. Starting from `""` with decimal `,`: keys `1 2 000` → `"12000"`; `0` → `""`; `000` → `""`; `decimal` → `"0,"`; `5 decimal decimal 2 5 9` → `"5,25"` (second decimal and third fraction digit ignored); `backspace` on `"5,25"` → `"5,2"`. Twelve `9`s and then `9` → still 12 digits. **formatTypedAmount** (normalize NBSP): `"1250000,5"`, IDR, id-ID → `Rp 1.250.000,5`; `"12."`, USD, en-US → `$12.`; `""`, IDR, en-US → `IDR 0`. **Round trip:** `parseAmount(formatAmountForInput(125000050, 'id-ID'), 'id-ID')` → 125000050. |
| `src/features/entries/Keypad.test.tsx` (**new**; a small harness holding `text` with `applyKey`, rendering `AmountReadout` + `Keypad`, language id) | (a) Click `1`, `2`, `5`, `0`, `000` → the readout reads `Rp 1.250.000`. (b) The decimal key is labelled `,` in Indonesian and `.` in English. (c) Click Backspace → `Rp 125.000`. (d) `keydown` `7` on `document.body` → `Rp 1.250.007`; `keydown` `7` while a text `<input>` is focused → unchanged. (e) The Save key is the form's submit button (`type="submit"`). |
| `src/features/entries/AmountField.test.tsx` (**new**) | Indonesian: type `1.250.000,5` → `parseAmount` of the last text is 125000050. English: `12.50` → 1250. `abc` → `parseAmount` returns null. |
| `src/features/entries/TagInput.test.tsx` (**new**) | Type `Food` then Enter → chip `food`. Type `food` again → no duplicate. Existing tags `pasar`, `parkir`: type `pa` → two options; press ArrowDown then Enter → the chip is added. Backspace in an empty field → the last chip is removed. |
| `src/features/entries/EntryForm.test.tsx` (**new**; `renderApp(<NewEntryScreen kind="expense" onKindChange={vi.fn()} />)`, two IDR wallets, `lastWalletId` = the second) | (a) The default wallet is the second one. (b) Press keypad keys `5`, `0`, `000`, type description `Belanja pasar`, add tag `pasar`, then press the keypad's Save key → the snapshot has one expense with `amount 5000000`, `tags ['pasar']`, `occurredAt` = the repo clock value, and the second wallet; `lastWalletId` is unchanged. (c) Choose the first wallet, change the time to `2026-12-01T08:30`, and save → `occurredAt === '2026-12-01T01:30:00.000Z'` and `lastWalletId` = the first wallet. (d) Empty description → an error and nothing is saved. (e) An archived wallet is not offered. (f) No wallets → the "Create a wallet first" link. (g) Save with no amount → the readout shows "Enter an amount greater than 0" and nothing is saved; pressing `1` clears the error. (h) No text input has focus after the screen mounts. |
| `src/features/entries/EditEntry.test.tsx` (**new**; seeded expense, `renderApp(<EditEntryScreen id={expense.id} />)`) | (a) The readout shows `Rp 50.000` (from `formatAmountForInput` text `50000`). Change the description and save → the row has the new description, the same amount, and a later `updatedAt`. Then press Backspace twice and `5` → the readout shows `Rp 505` and saving stores 50500. With `amountMode="field"`, the amount is a text input prefilled with `50000`. (b) Delete → a toast with Undo, and the entry no longer appears in `useAllEntries`. Click Undo → it is back. (c) A wallet select in edit mode offers only wallets with the same currency. |
| `src/features/home/HomeScreen.test.tsx` (**modify**) | 12 entries are seeded → 10 rows are shown, newest first, with a "See all" link. After adding an income of 100 through the repo, the totals update (a live query). |

```bash
npm test
```

**Manual check** (`npm run dev`, phone size): tap **+**. The OS keyboard must stay closed. Press `2`, `5`, `000` on the keypad, tap the description and type `Kopi`, add the tag `jajan`, and press the mustard Save key. The app returns to Home, the wallet balance drops by `Rp 25.000`, and the entry is on top. Open it, Delete, then tap Undo; the entry comes back.

## Done when

1. Income and expense entries can be added, edited and deleted. A description is required, the amount must be positive, and tags are lowercase, can be several, and autocomplete.
2. On phones, the amount is typed on the in-app keypad and the OS keyboard does not open until the description is tapped. Hardware keyboards can also type the amount. The screen follows DESIGN.md's "Add / edit entry screen".
3. Occurred-at defaults to the moment of saving and can be set to any local date and time.
4. The wallet defaults to the last one used, and archived wallets are not offered.
5. Every delete can be undone from a toast. The entry and balance come back unchanged.
6. Home shows the 10 most recent entries, and wallet detail shows its own entries. Balances update live.
7. `npm test` and `npm run typecheck` pass.
