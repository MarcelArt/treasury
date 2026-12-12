# 14 · Backup: export and import JSON and CSV

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** Settings → Backup can:
- **export JSON**: a complete backup, the same `LedgerDocument` as the Drive copy, including archived wallets and tombstones
- **export CSV**: one row per entry, for spreadsheets
- **import either format**, choosing **Merge** (by ID, newer edit wins) or **Replace everything** (after confirmation)

An import is checked completely before anything is written, and invalid files are rejected with row-level errors. Imported changes reach Drive at the next sync. CSV import reads only Treasury's own CSV format.

**Prerequisites:** [13](13-drive-sync.md) (`mergeLedgers`, `useSync().trigger`), [04](04-ledger-domain-rules.md) (`ledgerDocumentSchema`, `toLedgerDocument`, `parseAmount`).

**Ends when:** a JSON export imported into an empty account reproduces the ledger exactly, a CSV export round-trips its entries, and Replace propagates to Drive.

## Starting point

- `LedgerRepo.snapshot()` (step 05) returns all wallets and entries, including tombstones.
- `toLedgerDocument` and `ledgerDocumentSchema` are in `src/lib/ledger/` (step 04).
- `mergeLedgers(local, remote)` is in `src/lib/sync/merge.ts` (step 13).
- `SettingsScreen` has Language, Theme, Account, Tags and Sync sections (steps 03, 06, 12 and 13).
- `useSync()` (step 13) exposes the controller's `trigger`.

Files:

| Path | Change |
|---|---|
| `package.json` | dependencies `papaparse`, dev `@types/papaparse` |
| `src/lib/backup/integrity.ts` | **new**: `validateLedgerIntegrity()` |
| `src/lib/backup/json-backup.ts` | **new**: `exportLedgerJson()`, `parseLedgerJson()` |
| `src/lib/backup/csv-backup.ts` | **new**: `CSV_COLUMNS`, `exportEntriesCsv()`, `parseLedgerCsv()` |
| `src/lib/backup/import-ledger.ts` | **new**: `importLedger()` |
| `src/lib/backup/errors.ts` | **new**: `BackupFormatError` (holds `issues: { row?: number; message: string }[]`) |
| `src/lib/backup/download.ts` | **new**: `saveTextFile()` |
| `src/features/backup/BackupSection.tsx`, `ImportDialog.tsx` | **new** |
| `src/features/settings/SettingsScreen.tsx` | **modify**: add `BackupSection` |
| `src/lib/i18n/messages.{en,id}.ts` | **modify**: `backup` section |

## Design

1. **Install** the CSV library:

```bash
npm install papaparse
```

```bash
npm install -D @types/papaparse
```

2. **Integrity.** Both formats go through this check before importing:
   - every entry's `walletId` exists among the document's wallets
   - every `transferId` has exactly two entries: one expense and one income, with the same amount, in different wallets with the same currency
   - IDs are unique

   Each problem becomes an issue, and any issue rejects the whole import.

```ts
// src/lib/backup/integrity.ts (new)
export function validateLedgerIntegrity(snapshot: LedgerSnapshot): Array<{ row?: number; message: string }>
```

3. **JSON.** The export is `JSON.stringify(toLedgerDocument(await repo.snapshot(), nowIso()), null, 2)`, which is byte-compatible with the Drive copy, so a Drive file can be imported too. The parse runs `JSON.parse` → `ledgerDocumentSchema` → integrity. Zod issues become `BackupFormatError` issues that name their paths, e.g. `entries[4].amount: Number must be greater than 0`.

4. **CSV.** UTF-8 with a BOM (so Excel reads Indonesian text correctly), a header row, and one row per **non-deleted** entry:

```ts
// src/lib/backup/csv-backup.ts (new)
export const CSV_COLUMNS = [
  'entry_id', 'wallet_id', 'wallet_name', 'wallet_currency', 'kind', 'amount',
  'description', 'tags', 'occurred_at', 'transfer_id', 'created_at', 'updated_at',
] as const
// amount: plain decimal, '.' separator, no grouping: 125000050 → "1250000.50", 100000 → "1000"
// tags: joined with '|'  ("food|family"); transfer halves: two rows sharing transfer_id
export function exportEntriesCsv(snapshot: LedgerSnapshot): string           // Papa.unparse({ fields: [...CSV_COLUMNS], data })
export function parseLedgerCsv(text: string, now: string): LedgerSnapshot    // Papa.parse(text, { header: true, skipEmptyLines: true })
```

   Parsing rules (row numbers count the header as row 1):
   - Strip the BOM.
   - The header must contain at least `wallet_name`, `wallet_currency`, `kind`, `amount`, `description` and `occurred_at`.
   - `amount` goes through `parseAmount(value, 'en-US')`.
   - `kind` must be `income` or `expense`.
   - `occurred_at` must parse with `Date.parse` and is stored as `toISOString()`.
   - `tags` are split on `|` and run through `normalizeTags`.
   - A missing `entry_id` gets `newId()`. A missing `created_at` or `updated_at` gets `now`.
   - **Wallets** are rebuilt from the rows:
     - Rows are grouped by `wallet_id`. Without one, they are grouped by `wallet_name` + `wallet_currency`, matched against existing local wallets by the caller when merging, and otherwise given a new id.
     - The same `wallet_id` with two different currencies is an error.
     - Rebuilt wallets are `archived: false`.

   CSV can't carry archived wallets, empty wallets or tombstones. The UI says so: "Use JSON for a complete backup."

5. **Import.**

```ts
// src/lib/backup/import-ledger.ts (new)
export type ImportMode = 'merge' | 'replace'
export interface ImportReport { wallets: { added: number; updated: number; removed: number }; entries: { added: number; updated: number; removed: number } }

export async function importLedger(db: LedgerDb, imported: LedgerSnapshot, mode: ImportMode, clock: () => string): Promise<ImportReport>
```

   - **merge:** `const r = mergeLedgers(await repo.snapshot(), imported)`. Write `r.applyLocally` with `dirty: 1`, because those records came from the file and Drive doesn't have them yet. Records where the local copy is newer stay as they are. When importing a CSV, first match its wallets to existing local wallets by name + currency, so no duplicate wallets are created.
   - **replace:** in one `rw` transaction, with `now = clock()`:
     - every local wallet or entry whose id is not in `imported` is tombstoned (`deleted: true, updatedAt: now, dirty: 1`)
     - every imported record is written with `updatedAt: now, dirty: 1`, keeping its own `deleted` value

     Because `now` is newer than anything in Drive, the next sync makes the Drive copy equal the import ([ADR-0002](../adr/0002-local-first-ledger-merged-into-one-drive-file.md)).
   - After either mode, call `trigger('manual')`. If no token is valid, the indicator simply shows Reconnect.

6. **UI.**
   - `BackupSection` has three controls: "Export JSON (complete)", "Export CSV (entries)", and "Import…", a hidden `<input type="file" accept=".json,.csv,application/json,text/csv">`.
   - The format is detected from the extension, falling back to the first non-blank character (`{` means JSON).
   - `ImportDialog` steps:
     1. **Parse.** On failure, show up to 5 issues and a "+N more" count.
     2. **Preview.** "2 wallets, 148 entries", with the Merge / Replace choice and a short explanation of each.
     3. **Confirm Replace.** "This removes 3 wallets and 52 entries that aren't in the file, on this device and in Drive at the next sync." The confirm button repeats the action: "Replace everything".
     4. **Report.** A toast built from `ImportReport`.

```ts
// src/lib/backup/download.ts (new)
export async function saveTextFile(name: string, text: string, mime: string): Promise<void>
// iOS home-screen app ((navigator as any).standalone === true) and navigator.canShare?.({ files: [file] }) → navigator.share({ files: [file] })
// otherwise: Blob → URL.createObjectURL → <a download={name}> click → revokeObjectURL
```

   File names: `treasury-backup-YYYY-MM-DD.json` and `treasury-entries-YYYY-MM-DD.csv`, using the local date.

## Tests

| File | Setup → action → expected |
|---|---|
| `src/lib/backup/integrity.test.ts` (**new**) | An entry with an unknown wallet, a transfer with one half, a transfer with different amounts, a transfer across IDR and USD, and a duplicate id each produce one issue. A clean snapshot produces `[]`. |
| `src/lib/backup/json-backup.test.ts` (**new**) | (a) Round trip: seed wallets (one archived), entries (one tombstone, one transfer pair), export, then parse → equal to `repo.snapshot()`. (b) `'{'` → `BackupFormatError` "Not valid JSON". (c) `format: 'other'` or `schemaVersion: 2` → an error. (d) `entries[0].amount = 0` → an issue whose path contains `entries[0].amount`. |
| `src/lib/backup/csv-backup.test.ts` (**new**) | (a) The export starts with `﻿` and the header equals `CSV_COLUMNS.join(',')`. Amount 125000050 → `1250000.50`, 100000 → `1000`, tags `food\|family`. A description containing a comma, a quote or a newline is quoted correctly, and the tombstone is absent. (b) Round trip `parseLedgerCsv(exportEntriesCsv(s))`: the entries are equal (ids, amounts, tags, `occurredAt`, transfer pairs) and the wallets have their names and currencies. (c) A row with `amount=abc` on data row 2 → an issue with `row: 3`. (d) `kind=refund` → an issue. (e) Rows without `entry_id` or `wallet_id` → new ids, and two rows with the same `wallet_name` and currency share one wallet. (f) The same `wallet_id` with IDR and USD → an issue. |
| `src/lib/backup/import-ledger.test.ts` (**new**) | (a) **Merge:** local entry X has `updatedAt` t2 and the import has X at t1, plus a new Y → X is unchanged, Y is added with `dirty: 1`, and the report shows `entries.added 1`. (b) **Replace:** local has A, B; the import has B (older) and C → A is tombstoned, B is taken from the file with `updatedAt = now`, C is added, and all are dirty. Then `runSync` with a `FakeDrive` that holds a Drive copy with A, B and D → after the sync the Drive document has A and D tombstoned and B and C current. (c) CSV merge into a ledger that already has "Personal IDR" → no duplicate wallet is created. |
| `src/features/backup/BackupSection.test.tsx` (**new**) | (a) Export JSON → `saveTextFile` (mocked) receives `treasury-backup-2026-12-12.json` with the clock fixed to that date. (b) Upload a valid JSON with `user.upload` → the preview shows the counts. Choose Merge → a report toast, and the data is visible. (c) Choose Replace → the confirmation step is required. (d) Upload an invalid CSV → the issues are listed and nothing is written. |

```bash
npm test
```

**Manual checks:**
1. Export JSON, sign out with "remove local data" ticked, sign in as a different Google account, import the file with Merge, and check that the data matches.
2. Export CSV, open it in LibreOffice or Excel, and check that Indonesian text and amounts display correctly. Add a row without `entry_id`, save it as CSV, and import it with Merge: the new entry appears.
3. On an iPhone home-screen install (after step 15), Export JSON opens the share sheet.

## Done when

1. JSON export is a complete, re-importable backup, including archived wallets and deleted markers, in the same format as the Drive copy.
2. CSV export has one row per entry with the documented columns, and opens correctly in spreadsheet apps.
3. Both formats import with Merge (newer edit wins) or Replace (after confirmation, and Drive follows at the next sync). An invalid file is rejected as a whole, with row-level messages.
4. CSV import reads only Treasury's own columns. Mapping other apps' CSV formats stays deferred.
5. `npm test` and `npm run typecheck` pass.
