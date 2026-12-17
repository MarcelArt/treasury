# 20 · Wallet-scoped Add and Edit Entry overlays with decimal InputGroup

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** Adding and editing entries and transfers are strictly wallet-scoped overlays (`shadcn Dialog` on Tablet/Desktop `>= 768px`, bottom `shadcn Drawer` on Phone `< 768px`) using a standard compact decimal `InputGroup` (`inputMode="decimal"`) instead of the v1 3D calculator keypad. Adding an entry locks the form to the currently selected wallet (and locks `From` to that wallet when adding a `Transfer`, offering only active same-currency `To` wallets). Editing an existing non-transfer entry also locks its wallet. Standalone full-screen `/entries/new` and `/entries/$entryId` calculator pages are retired into clean redirects.

**Prerequisites:** [17](17-shadcn-foundation-and-tokens.md) (`Dialog`, `Drawer`, `FieldGroup`, `InputGroup`, `ToggleGroup`, `Select`), [18](18-three-tier-app-shell.md) (`useIsTablet`, global `+` removed), [19](19-accounting-ledger-engine.md) (i18n keys and `walletLedgerSearchSchema`).

**Ends when:** `AddEntryOverlay` and `EditEntryOverlay` create, edit, and delete (with Undo toast) entries and transfers inside a compact `Dialog` or `Drawer` with locked wallet scoping and decimal text input, legacy `/entries/new` and `/entries/$entryId` routes redirect safely, and `npm test` and `npm run typecheck` pass.

## Starting point

- `src/features/entries/Keypad.tsx`, `keypad-text.ts`, `AmountReadout.tsx`, and `AmountField.tsx` implement the Braun calculator keypad and recessed LCD readout.
- `src/features/entries/EntryForm.tsx` renders a `<WalletSelect>` dropdown allowing any wallet to be picked while adding or editing, and switches between `AmountReadout` + `Keypad` and `AmountField`.
- `src/features/transfers/TransferForm.tsx` renders `<WalletSelect>` for both `From` and `To` in add and edit modes, plus `Keypad`.
- `src/features/entries/NewEntryScreen.tsx` and `src/routes/_app/entries/new.tsx` render a full-screen calculator at `/entries/new?kind=...&walletId=...`.
- `src/features/entries/EditEntryScreen.tsx` and `src/routes/_app/entries/$entryId.tsx` render a full-screen editor at `/entries/$entryId`.
- `src/lib/money/money.ts` already exports `parseAmount(text, intlLocale)` and `formatAmountForInput(hundredths, intlLocale)`, which parse and format plain locale decimal strings (`"186000"`, `"186.000"`, `"12,50"`, `"12.50"`).

Files to create, modify, or delete:

| Path | Change |
|---|---|
| `src/features/entries/DecimalAmountInput.tsx`, `DecimalAmountInput.test.tsx` | **new**: `shadcn` `InputGroup` + `InputGroupAddon` (currency code/symbol) + `InputGroupInput` (`inputMode="decimal"`, `tabular-nums`, `aria-invalid`) replacing `AmountField`, `AmountReadout`, and `Keypad` |
| `src/features/entries/KindSwitch.tsx` | **modify**: rebuild on `shadcn` `ToggleGroup` + `ToggleGroupItem` (`Expense`, `Income`, and optional `Transfer`) |
| `src/features/entries/TagInput.tsx`, `OccurredAtField.tsx` | **modify**: restyle on compact `shadcn` `Input`, `Badge`, `Popover`, and `Button` (`h-9 md:h-8`) |
| `src/features/entries/EntryForm.tsx`, `EntryForm.test.tsx` | **modify**: `FieldGroup` + `Field` layout, `DecimalAmountInput`, **locked wallet badge** (no `<WalletSelect>`), compact footer (`Delete` on left when editing, `Cancel`, mustard `Save`) |
| `src/features/transfers/TransferForm.tsx`, `TransferForm.test.tsx`, `EditTransfer.test.tsx` | **modify**: `FieldGroup` + `Field`, `DecimalAmountInput`; in `mode="add"`, lock `From` to `fromWalletId` (read-only badge) and render `shadcn` `Select` (`SelectGroup` + `SelectItem`) only for same-currency active `To` wallets; in `mode="edit"`, allow editing amount, description, tags, occurredAt, and same-currency `From`/`To` pair |
| `src/features/entries/EntryOverlay.tsx`, `EntryOverlay.test.tsx` | **new**: `AddEntryOverlay` (`{ walletId, kind, open, onKindChange, onOpenChange }`) and `EditEntryOverlay` (`{ entryId, open, onOpenChange }`), mounting `Dialog` when `useIsTablet()` is `true` (`>= 768px`) and bottom `Drawer` on phones (`< 768px`) |
| `src/routes/_app/entries/new.tsx` | **modify**: redirect `/entries/new?walletId=W&kind=K` → `/wallets/W?add=K` (or `/wallets` when `walletId` is absent) |
| `src/routes/_app/entries/$entryId.tsx` | **modify**: resolve `useEntry(entryId)` and redirect to `/wallets/$walletId?entry=$entryId` (or `/history` if missing) |
| `src/features/entries/{Keypad.tsx,Keypad.test.tsx,keypad-text.ts,keypad-text.test.ts,AmountReadout.tsx,AmountField.tsx,AmountField.test.tsx,NewEntryScreen.tsx,EditEntryScreen.tsx,EditEntry.test.tsx}` | **delete** (replaced by `DecimalAmountInput` and `EntryOverlay` + `EntryOverlay.test.tsx`) |

## Design

1. **Standard decimal `InputGroup` (`src/features/entries/DecimalAmountInput.tsx`).** Uses `InputGroup`, `InputGroupAddon`, and `InputGroupInput` so desktop keyboards type directly and phones open the native decimal keypad without an in-app calculator grid:

```tsx
// src/features/entries/DecimalAmountInput.tsx (new)
import { InputGroup, InputGroupAddon, InputGroupInput } from '#/components/ui/input-group'

export function DecimalAmountInput({
  id,
  currency,
  value,
  onChange,
  invalid,
  describedBy,
}: {
  id: string
  currency: string
  value: string
  onChange: (next: string) => void
  invalid?: boolean
  describedBy?: string
}) {
  return (
    <InputGroup>
      <InputGroupAddon className="font-semibold text-muted-foreground">{currency}</InputGroupAddon>
      <InputGroupInput
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="0"
        aria-required="true"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className="font-semibold tabular-nums"
      />
    </InputGroup>
  )
}
```

2. **Locked-wallet `EntryForm` and `TransferForm`.**
   - `EntryForm` receives `wallet: Wallet` (instead of a mutable `walletId` selector). The header or first row displays `<Badge variant="outline">{wallet.name} ({wallet.currency})</Badge>` as read-only context. Neither adding nor editing a plain income/expense renders a wallet picker.
   - If `wallet.archived` is `true` in add mode (`entry === undefined`), `AddEntryOverlay` refuses to render the add form (closes or renders a read-only archived notice), enforcing that new entries cannot be added to archived wallets. Editing an existing entry inside an archived wallet remains allowed.
   - In `TransferForm` (`mode === 'add'`), `fromWallet` is locked to the selected wallet (`fromWalletId`), and only `To` renders a `<Select>` containing `<SelectGroup>` of active wallets where `w.currency === fromWallet.currency && w.id !== fromWallet.id`. When no other active wallet shares `fromWallet.currency`, show `m.transfers.noDestination(fromWallet.currency)` and disable `Save`.
   - Switching `kind` across `'expense' | 'income' | 'transfer'` inside `AddEntryOverlay` preserves the in-progress `EntryDraft` (`{ amountText, description, tags, occurredAt }`).

3. **Responsive `Dialog` / `Drawer` shell (`src/features/entries/EntryOverlay.tsx`).**

```tsx
// src/features/entries/EntryOverlay.tsx (new — responsive shell contract)
export function AddEntryOverlay({
  wallet,
  wallets,
  kind,
  open,
  onKindChange,
  onOpenChange,
}: {
  wallet: Wallet
  wallets: readonly Wallet[]
  kind: EntryFormKind
  open: boolean
  onKindChange: (kind: EntryFormKind) => void
  onOpenChange: (open: boolean) => void
}) {
  const isTablet = useIsTablet()
  const { m } = useI18n()
  if (!open || wallet.archived) return null
  const title = m.entries.addToWallet(wallet.name)
  // Desktop & Tablet (>= 768px): centered compact Dialog (max-w-[440px] p-4)
  // Phone (< 768px): bottom Drawer with DrawerTitle + safe-area bottom padding
  ...
}
```

   `EditEntryOverlay({ entryId, open, onOpenChange })` loads `useEntry(entryId)` and `useWallets({ includeArchived: true })`. For `entry.transferId !== null` it mounts `TransferForm` (`mode="edit"`); otherwise `EntryForm` (`entry`). Clicking `Delete` calls `repo.deleteEntry(entry.id)`, closes the overlay immediately, and triggers `toast.show({ message, action: { label: m.toast.undo, onAction: undo }, durationMs: UNDO_DELETE_MS })`.

## Tests

| File | Interface under test | Setup → action → expected |
|---|---|---|
| `src/features/entries/DecimalAmountInput.test.tsx` (**new**) | `DecimalAmountInput` + `amountFromText` | Renders currency addon (`IDR` / `USD`), `inputMode="decimal"`, parses `"186.000"` (`id-ID`) and `"12.50"` (`en-US`) into hundredths, and marks `aria-invalid="true"` when `0` or empty on submit. |
| `src/features/entries/EntryForm.test.tsx` (**modify**) | `EntryForm` | (a) No wallet `<select>` or combobox is rendered in add or edit mode; the locked wallet's name and currency badge are shown. (b) Typing amount + description + tags and clicking `Save` writes to `wallet.id` via `repo.addEntry`. (c) Empty amount or empty description prevents save and sets `data-invalid` / `aria-invalid`. |
| `src/features/transfers/TransferForm.test.tsx` (**modify**) | `TransferForm` (`mode="add"`) | (a) `From` is locked to `Pribadi (IDR)` with no `From` dropdown; `To` offers `Katering (IDR)` and excludes `Pribadi`, archived wallets, and `Dollar savings (USD)`. (b) With no other `IDR` wallet, `Save` is disabled and `noDestination('IDR')` is shown. |
| `src/features/transfers/EditTransfer.test.tsx` (**modify**) | `EditEntryOverlay` on a transfer half | Updates amount and description across both linked halves; clicking `Delete` tombstones both halves and clicking `Undo` in the toast restores both. |
| `src/features/entries/EntryOverlay.test.tsx` (**new**) | `AddEntryOverlay`, `EditEntryOverlay` | (a) `matchMedia` `< 768px` renders bottom `Drawer` with `DrawerTitle`; `>= 768px` renders `Dialog` with `DialogTitle`. (b) Switching `Expense` → `Income` → `Transfer` preserves typed amount and description. (c) Passing an archived `wallet` to `AddEntryOverlay` renders nothing, while `EditEntryOverlay` on an entry in that archived wallet opens and saves edits. |

```bash
npm test && npm run typecheck
```

**Manual check (`npm run dev`):**
1. Open an overlay at `1280×800` (centered `Dialog`) and at `390×844` (bottom `Drawer`). Confirm there is no 3D keypad, no wallet dropdown on Income/Expense, and pressing `Escape` or clicking outside closes the overlay.

## Done when

1. The 3D calculator keypad and LCD readout components are removed and replaced by `DecimalAmountInput` (`InputGroup` + `inputMode="decimal"`).
2. Adding an entry or transfer is locked to the supplied active wallet (`From` locked on transfers), and editing a non-transfer entry locks its wallet.
3. Archived wallets cannot open `AddEntryOverlay`, while their existing entries remain editable via `EditEntryOverlay`.
4. Overlays render as a compact `Dialog` on Tablet/Desktop (`>= 768px`) and a bottom `Drawer` on Phone (`< 768px`), and legacy `/entries/*` URLs redirect cleanly.
5. `npm test` and `npm run typecheck` pass.
