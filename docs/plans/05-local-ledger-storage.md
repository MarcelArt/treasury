# 05 · On-device storage (local copy in IndexedDB)

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** a Dexie database per Google account holds the **local copy**: wallets, entries and sync metadata. `LedgerRepo` performs every write the product needs and enforces the rules that need data:

- the currency locks once a wallet has entries
- only an empty wallet can be deleted
- transfers need the same currency
- transfer halves always change together
- deletes are tombstones that can be undone
- tag rename, merge and delete apply across all entries

Every write marks the record `dirty` so step 13 knows what to upload. React hooks read live data.

**Prerequisites:** [04](04-ledger-domain-rules.md).

**Ends when:** `LedgerRepo` and the hooks are fully tested against `fake-indexeddb`. No screens use them yet; step 06 opens the database for the signed-in account.

## Starting point

- Types, schemas and helpers come from step 04: `Wallet`, `Entry`, `walletInputSchema`, `entryInputSchema`, `transferInputSchema`, `normalizeTags`, `newId`, `nowIso`, `toLedgerDocument`.
- `src/test/setup.ts` (step 02) already imports `fake-indexeddb/auto`.
- Background: [ADR-0002](../adr/0002-local-first-ledger-merged-into-one-drive-file.md) (tombstones, dirty records, one database per account) and [ADR-0004](../adr/0004-transfers-as-linked-entry-pairs.md).

Files (all **new**):

| Path | Exports |
|---|---|
| `src/lib/db/ledger-db.ts` | `LedgerDb`, `StoredWallet`, `StoredEntry`, `SyncMeta`, `ledgerDbName`, `openLedgerDb`, `deleteLedgerDb` |
| `src/lib/db/ledger-repo.ts` | `LedgerRepo`, `WalletHasEntriesError`, `CurrencyLockedError`, `TransferCurrencyMismatchError`, `NotFoundError` |
| `src/lib/db/hooks.ts` | `useWallets`, `useWallet`, `useEntries`, `useAllEntries`, `useEntry`, `useTransferPair`, `usePendingCount`, `useTags` |
| `src/lib/db/ledger-context.tsx` | `LedgerProvider`, `useLedger` |

## Design

1. **Install** the database libraries:

```bash
npm install dexie dexie-react-hooks
```

2. **Schema.** Use `declare` for table fields, because the TS target ES2022 enables `useDefineForClassFields`. A `!` field would shadow Dexie's tables. IndexedDB cannot index booleans, so `dirty` is stored as `0 | 1`.

```ts
// src/lib/db/ledger-db.ts (new)
import Dexie, { type EntityTable } from 'dexie'
import type { Entry, Wallet } from '#/lib/ledger/types'

export type StoredWallet = Wallet & { dirty: 0 | 1 }
export type StoredEntry = Entry & { dirty: 0 | 1 }
export interface SyncMeta {
  key: 'sync'
  driveFolderId: string | null
  driveFileId: string | null
  remoteVersion: string | null   // Drive file `version` at last successful sync
  lastSyncedAt: string | null
}

export class LedgerDb extends Dexie {
  declare wallets: EntityTable<StoredWallet, 'id'>
  declare entries: EntityTable<StoredEntry, 'id'>
  declare meta: EntityTable<SyncMeta, 'key'>
  constructor(name: string) {
    super(name)
    this.version(1).stores({
      wallets: 'id, dirty, updatedAt',
      entries: 'id, walletId, occurredAt, transferId, *tags, dirty, updatedAt, [walletId+occurredAt]',
      meta: 'key',
    })
  }
}

export const ledgerDbName = (accountId: string) => `treasury-${accountId}`
export const openLedgerDb = (accountId: string) => new LedgerDb(ledgerDbName(accountId))
export const deleteLedgerDb = (accountId: string) => Dexie.delete(ledgerDbName(accountId))
```

3. **Repository.** Every method runs in one `db.transaction('rw', …)`. Writes stamp `updatedAt = clock()` and set `dirty: 1`. Inputs go through the step-04 input schemas, so invalid input throws a `ZodError`. The clock is injected so tests are deterministic.

```ts
// src/lib/db/ledger-repo.ts (new)
export class LedgerRepo {
  constructor(private db: LedgerDb, private clock: () => string = nowIso) {}

  // wallets
  createWallet(input: { name: string; currency: string }): Promise<Wallet>
  updateWallet(id: string, patch: { name?: string; currency?: string; archived?: boolean }): Promise<void>
  //   currency change when the wallet has ≥1 non-deleted entry → CurrencyLockedError
  deleteWallet(id: string): Promise<void>
  //   any non-deleted entry → WalletHasEntriesError; else tombstone (deleted: true)

  // entries (income / expense)
  addEntry(input: EntryInput): Promise<Entry>            // input.tags normalized; occurredAt defaults to clock()
  updateEntry(id: string, patch: Partial<EntryInput>): Promise<void>
  //   entry with transferId → delegates to updateTransfer for the pair
  deleteEntry(id: string): Promise<{ undo: () => Promise<void> }>
  //   tombstones the entry, or BOTH halves when it has a transferId; undo restores the same ids

  // transfers (ADR-0004)
  addTransfer(input: TransferInput): Promise<{ transferId: string; expense: Entry; income: Entry }>
  //   wallets must exist, differ, be active and share currency → else TransferCurrencyMismatchError
  updateTransfer(transferId: string, patch: Partial<TransferInput>): Promise<void>
  //   rewrites both halves with the same updatedAt

  // tags
  renameTag(from: string, to: string): Promise<number>   // also merges if `to` already exists; returns entries changed
  deleteTag(tag: string): Promise<number>

  // sync helpers (used by steps 13 and 14)
  snapshot(): Promise<LedgerSnapshot>                    // all rows incl. tombstones, without `dirty`
  pendingCount(): Promise<number>                        // dirty wallets + dirty entries
}
```

   The transfer write, showing the invariant step 09 relies on:

```ts
async addTransfer(input: TransferInput) {
  const t = transferInputSchema.parse(input)
  return this.db.transaction('rw', this.db.wallets, this.db.entries, async () => {
    const [from, to] = await Promise.all([this.db.wallets.get(t.fromWalletId), this.db.wallets.get(t.toWalletId)])
    if (!from || !to || from.deleted || to.deleted) throw new NotFoundError('wallet')
    if (from.currency !== to.currency) throw new TransferCurrencyMismatchError(from.currency, to.currency)
    const now = this.clock()
    const transferId = newId()
    const common = { amount: t.amount, description: t.description, tags: normalizeTags(t.tags),
      occurredAt: t.occurredAt ?? now, transferId, deleted: false, createdAt: now, updatedAt: now, dirty: 1 as const }
    const expense: StoredEntry = { id: newId(), walletId: from.id, kind: 'expense', ...common }
    const income: StoredEntry = { id: newId(), walletId: to.id, kind: 'income', ...common }
    await this.db.entries.bulkAdd([expense, income])
    return { transferId, expense: strip(expense), income: strip(income) }
  })
}
```

   `EntryInput` is `{ walletId, kind, amount, description, tags, occurredAt? }`. `TransferInput` is `{ fromWalletId, toWalletId, amount, description, tags, occurredAt? }`. Both are inferred from the step-04 schemas with `z.input`.

4. **Hooks.** These wrap `useLiveQuery` from `dexie-react-hooks`. Each returns `undefined` while loading, and none of them returns tombstones.

```ts
// src/lib/db/hooks.ts (new)
export function useWallets(opts?: { includeArchived?: boolean }): Wallet[] | undefined   // sorted by name
export function useWallet(id: string): Wallet | null | undefined
export function useAllEntries(): Entry[] | undefined                                     // newest occurredAt first
export function useEntries(walletId: string): Entry[] | undefined                         // uses [walletId+occurredAt]
export function useEntry(id: string): Entry | null | undefined
export function useTransferPair(transferId: string | null): { expense: Entry; income: Entry } | null | undefined
export function usePendingCount(): number | undefined
export function useTags(): Array<{ tag: string; count: number }> | undefined             // collectTags over live entries
```

5. **Context.** `LedgerProvider({ accountId, children })` opens the database with `useMemo(() => openLedgerDb(accountId), [accountId])`, creates `new LedgerRepo(db)`, and closes the database on unmount or when the account changes. `useLedger()` returns `{ db, repo, accountId }`, and throws if it is called outside the provider. Tests can pass `repo` and `db` in directly through an optional `value` prop.

## Tests

`src/lib/db/ledger-repo.test.ts` (**new**). Each test opens `new LedgerDb('test-' + crypto.randomUUID())` and injects a clock that counts up (`2026-01-01T00:00:00.000Z`, then +1 s per call).

| Case | Setup → action → expected |
|---|---|
| Create wallet | `createWallet({ name: 'Catering', currency: 'IDR' })` → the stored row has `archived: false`, `deleted: false`, `dirty: 1`. |
| Balance starts at zero | new wallet → `walletBalances` over its entries returns 0 or nothing. |
| Currency lock | wallet with one entry → `updateWallet(id, { currency: 'USD' })` rejects with `CurrencyLockedError`. After that entry is deleted, it succeeds. |
| Delete wallet | wallet with an entry → `WalletHasEntriesError`. Empty wallet → row has `deleted: true`, `dirty: 1`, and `useWallets` no longer returns it. |
| Add entry | `addEntry` with tags `['Food',' food ']` and no `occurredAt` → tags are `['food']` and `occurredAt` equals the clock value. |
| Validation | description `''` → `ZodError`. Amount `0` → `ZodError`. |
| Delete + undo | `deleteEntry(id)` → the row has `deleted: true`. `undo()` → `deleted: false`, with a later `updatedAt`. |
| Transfer pair | `addTransfer` IDR→IDR → two rows share a `transferId`: an expense in the source and an income in the destination, with the same amount and `updatedAt`. |
| Transfer currency | IDR→USD → `TransferCurrencyMismatchError`. Same wallet → `ZodError`. |
| Transfer update | `updateEntry(expenseId, { amount: 500 })` → both halves have amount 500 and the same new `updatedAt`. |
| Transfer delete | `deleteEntry(incomeId)` → both halves are tombstoned. `undo()` restores both. |
| Tag rename/merge | entries tagged `['a']`, `['a','b']`, `['b']`; `renameTag('a','b')` returns 2 → tags are `['b']`, `['b']`, `['b']`, and only the changed rows have new `updatedAt` and `dirty: 1`. |
| Tag delete | `deleteTag('b')` → the tag is removed everywhere and the count of changed rows is returned. |
| Snapshot | the result includes tombstones and has no `dirty` key. |
| Pending count | 2 dirty wallets + 3 dirty entries → `pendingCount()` returns 5. |

`src/lib/db/hooks.test.tsx` (**new**): render a small component that uses `useWallets()` inside `LedgerProvider value={{ db, repo }}`. `await repo.createWallet(...)` → the wallet name appears through `findByText`, which proves the query updates live. An archived wallet is hidden unless `includeArchived` is set.

```bash
npm test
```

## Done when

1. Each Google account gets its own IndexedDB database `treasury-<accountId>`, with `wallets`, `entries` and `meta` stores.
2. Wallets start at zero. The currency locks after the first entry. Only empty wallets can be deleted; the others are archived.
3. Entries need a description, a positive integer amount and normalized tags, and their occurred-at defaults to now.
4. Transfers create, edit, delete and restore both linked halves together, and only between different wallets with the same currency.
5. Deletes are undoable tombstones. Every write marks the record `dirty`, and `pendingCount()` counts them.
6. Tag rename (with merge) and delete rewrite all affected entries.
7. `npm test` and `npm run typecheck` pass.
