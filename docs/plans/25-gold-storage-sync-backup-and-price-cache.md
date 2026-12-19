# 25 · Local Dexie storage, optional wallet-link lifecycle, Drive sync, JSON backup and offline price cache

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** Personal **gold holdings** live in the account's Dexie database (v2), sync record-by-record with Google Drive (`schemaVersion: 2`, upgrading `schemaVersion: 1` seamlessly), round-trip through JSON backup/import (while entries-only CSV imports preserve existing gold holdings), enforce the optional IDR wallet-link lifecycle atomically in `LedgerRepo`, and fetch/cache the latest public **gold price snapshot** per device for offline use.

**Prerequisites:** [05](05-local-ledger-storage.md) (Dexie & `LedgerRepo`), [13](13-drive-sync.md) (Drive sync), [14](14-backup-export-import.md) (JSON & CSV backup), [23](23-gold-price-server-cron-and-db.md) (`GET /api/gold-prices/latest`), [24](24-gold-domain-valuation-and-i18n.md) (gold types, schemas, v2 `LedgerDocument`).

**Ends when:** Dexie v2 upgrades existing databases cleanly, all `LedgerRepo` gold CRUD + wallet-link + Undo + Drive sync + JSON/CSV backup + offline price cache tests pass via `npm test` and `npm run typecheck`.

## Starting point

- `src/lib/db/ledger-db.ts` defines Dexie `version(1)` with `wallets`, `entries`, and `meta`.
- `src/lib/db/ledger-repo.ts` owns all local mutations (`createWallet`, `addEntry`, `updateEntry`, `deleteEntry`, `addTransfer`, `snapshot`, `pendingCount`).
- `src/lib/db/hooks.ts` exposes reactive `useLiveQuery` hooks (`useWallets`, `useEntries`, `useAllEntries`, `usePendingCount`, `useTags`).
- `src/lib/sync/merge.ts` (`mergeLedgers`, `expireBefore`) and `src/lib/sync/sync-engine.ts` (`runSync`, `parseRemote`, `applyRemote`, `writeTombstones`, `clearDirty`) merge only `wallets` and `entries`.
- `src/lib/backup/integrity.ts`, `json-backup.ts`, `csv-backup.ts`, `import-ledger.ts`, and `parse-backup.ts` validate, export, and import `wallets` and `entries` only (`json-backup.ts` currently rejects `schemaVersion !== 1`).
- `src/lib/services.tsx` and `src/test/services.tsx` provide `AppServices` for network/storage dependency injection.

Files to create or modify:

| Path | Change |
|---|---|
| `src/lib/db/ledger-db.ts` | **modify**: add `StoredGoldHolding = GoldHolding & { dirty: 0 \| 1 }`, `declare goldHoldings: EntityTable<StoredGoldHolding, 'id'>`, and Dexie `this.version(2).stores({ ..., goldHoldings: 'id, brand, purchasedAt, linkedEntryId, dirty, updatedAt' })` |
| `src/lib/db/ledger-repo.ts`, `src/lib/db/ledger-repo.test.ts` | **modify**: add `GoldWalletCurrencyError`, `FuturePurchaseDateError`; extend `NotFoundError` to include `'goldHolding'`; add `addGoldHolding`, `updateGoldHolding`, `deleteGoldHolding`; update `deleteEntry` to unlink any referencing holding; update `snapshot` and `pendingCount` |
| `src/lib/db/hooks.ts`, `src/lib/db/hooks.test.tsx` | **modify**: add `useGoldHoldings()`, `useGoldHolding(id)`, `useLinkedGoldHoldingsByEntryId()`; include dirty `goldHoldings` in `usePendingCount()` |
| `src/lib/sync/merge.ts`, `src/lib/sync/merge.test.ts` | **modify**: merge and expire `goldHoldings` alongside `wallets` and `entries` |
| `src/lib/sync/sync-engine.ts`, `src/lib/sync/sync-engine.test.ts` | **modify**: read/write/clear dirty `goldHoldings` and accept `schemaVersion: 1` or `2` remote Drive files |
| `src/lib/backup/integrity.ts`, `src/lib/backup/integrity.test.ts` | **modify**: validate unique `goldHoldings` ids and live `linkedEntryId` references |
| `src/lib/backup/json-backup.ts`, `src/lib/backup/json-backup.test.ts` | **modify**: allow `schemaVersion === 1 \|\| schemaVersion === 2` before `ledgerDocumentSchema.safeParse` |
| `src/lib/backup/parse-backup.ts`, `src/lib/backup/csv-backup.ts` | **modify**: pass `goldHoldings` through `parseBackupFile`; return `goldHoldings: []` from `parseLedgerCsv` |
| `src/lib/backup/import-ledger.ts`, `src/lib/backup/import-ledger.test.ts` | **modify**: include `goldHoldings` in `ImportReport`, `planImport`, and `importLedger`; preserve local `goldHoldings` on entries-only CSV imports |
| `src/lib/gold/price-cache.ts`, `src/lib/gold/price-cache.test.ts` | **new**: device-local `goldPriceCache` (`localStorage` key `'treasury.goldPrices.latest'`, validated via `goldPriceSnapshotSchema`) |
| `src/lib/gold/price-client.ts`, `src/lib/gold/use-gold-prices.ts`, `src/lib/gold/use-gold-prices.test.tsx` | **new**: `GoldPriceClient` (`fetchLatest()`), `createHttpGoldPriceClient()`, and `useLatestGoldPrice()` TanStack Query hook with offline cache fallback |
| `src/lib/services.tsx`, `src/test/fakes/fake-gold-price.ts`, `src/test/services.tsx`, `src/test/factories.ts` | **modify/new**: wire `goldPrices: GoldPriceClient` into `AppServices`, add `FakeGoldPriceClient`, add `makeGoldHolding` and `makeGoldPriceSnapshot` test factories |

## Design

1. **Dexie v2 upgrade (`src/lib/db/ledger-db.ts`).** Keep `this.version(1).stores(...)` untouched and add `this.version(2).stores(...)` so existing IndexedDB databases upgrade automatically without losing wallets or entries:

```ts
// src/lib/db/ledger-db.ts (modify inside constructor)
this.version(2).stores({
  wallets: 'id, dirty, updatedAt',
  entries: 'id, walletId, occurredAt, transferId, *tags, dirty, updatedAt, [walletId+occurredAt]',
  goldHoldings: 'id, brand, purchasedAt, linkedEntryId, dirty, updatedAt',
  meta: 'key',
})
```

2. **Optional IDR wallet-link lifecycle (`src/lib/db/ledger-repo.ts`).** Every gold write runs in one Dexie transaction across `wallets`, `entries`, and `goldHoldings` with one `updatedAt = this.clock()` and `dirty: 1`:

```ts
// src/lib/db/ledger-repo.ts (new method contracts)
export interface AddGoldHoldingInput extends GoldHoldingInput {
  /** Optional localized description for the linked wallet expense (defaults to "Gold purchase: Antam 5g"). */
  linkedDescription?: string
}

export type GoldHoldingPatch = Partial<Omit<AddGoldHoldingInput, 'walletId'>> & {
  /**
   * - `undefined`: keep current wallet link as-is
   * - `null`: unlink from the wallet expense (entry remains in the wallet)
   * - `string`: link to this active IDR wallet (creates an expense if unlinked, or moves the linked expense)
   */
  walletId?: string | null
}
```

   Enforce these invariants:
   - **No future timestamps:** validate `!isPurchasedAtInFuture(purchasedAt, Date.parse(now))`; throw `FuturePurchaseDateError` otherwise.
   - **IDR active wallet only:** when linking to `walletId`, verify `!wallet.deleted`, `!wallet.archived` (throw `WalletArchivedError`), and `wallet.currency === 'IDR'` (throw `GoldWalletCurrencyError`).
   - **Add with `walletId`:** create `StoredEntry` (`kind: 'expense'`, `amount: h.buyPrice`, `occurredAt: purchasedAt`, `description`, `tags: ['gold']`, `transferId: null`) and `StoredGoldHolding` (`linkedEntryId: entry.id`) atomically.
   - **Edit while linked:** if the holding still has a live `linkedEntryId` and `patch.walletId !== null`, update the linked expense's `amount`, `occurredAt`, `description` (if `linkedDescription` provided), and `walletId` (if moved to another active IDR wallet) with the same `updatedAt`.
   - **Delete holding (`deleteGoldHolding`):** tombstone the holding AND its live linked entry (if any) together; return `{ undo }` that restores the holding and (if its wallet still exists and is `IDR`) restores the linked entry.
   - **Wallet-side delete (`deleteEntry`):** expand `deleteEntry`'s transaction to `this.db.entries, this.db.goldHoldings`. For any live `goldHoldings` row where `linkedEntryId === entry.id`, write `{ ...holding, linkedEntryId: null, updatedAt, dirty: 1 }` so deleting the wallet expense cleanly unlinks the holding instead of deleting it or leaving a dangling link.

3. **Drive sync and backup (`merge.ts`, `sync-engine.ts`, `integrity.ts`, `import-ledger.ts`).**
   - `mergeLedgers` runs `mergeRecords` on `goldHoldings` with `canonicalGoldHolding`.
   - `expireBefore` tombstones live `goldHoldings` older than `replacedAt`.
   - `validateLedgerIntegrity` rejects duplicate `goldHoldings` ids, and for every live holding with `linkedEntryId !== null`, checks that the referenced entry exists and is not deleted (and belongs to an `IDR` wallet).
   - `planImport` includes `goldHoldings` in `ImportReport` (`{ wallets, entries, goldHoldings }`). When `format === 'csv'`, `planImport` never tombstones or overwrites local `goldHoldings` (`writes.goldHoldings = []`) so importing an entries-only CSV cannot wipe a user's gold portfolio.
   - `sync-engine.ts` `applyRemote`, `writeTombstones`, and `clearDirty` include `db.goldHoldings` in their transactions.

4. **Gold price client, offline cache & hook (`src/lib/gold/price-client.ts`, `price-cache.ts`, `use-gold-prices.ts`).**
   - `createHttpGoldPriceClient()` fetches `GET /api/gold-prices/latest`, validates the JSON with `goldPriceSnapshotSchema`, and throws on non-2xx or invalid payloads.
   - `goldPriceCache.read()` / `goldPriceCache.write(snapshot)` persists the latest valid snapshot to `localStorage` under `'treasury.goldPrices.latest'` (tolerating private-mode storage errors identically to `deviceSettings`).
   - `useLatestGoldPrice()` wraps `useQuery({ queryKey: ['gold-prices', 'latest'], queryFn: async () => { const s = await goldPrices.fetchLatest(); goldPriceCache.write(s); return s }, staleTime: 5 * 60_000, retry: 1 })` and falls back to `goldPriceCache.read()` whenever the query is loading or errored offline, returning `{ snapshot, isOfflineFallback, isLoading, isFetching, error, refetch }`.

## Tests

Run `npm test` and `npm run typecheck`.

| File | Interface under test | Setup → action → expected |
|---|---|---|
| `src/lib/db/ledger-repo.test.ts` | `LedgerRepo` gold methods & `deleteEntry` | Add standalone holding → saved with `linkedEntryId: null`, `dirty: 1`. Add linked to IDR wallet → holding + expense created with matching `amount`, `occurredAt`, `tags: ['gold']`, same `updatedAt`. Add linked to USD or archived wallet → throws `GoldWalletCurrencyError` / `WalletArchivedError`. Future `purchasedAt` → throws `FuturePurchaseDateError`. Edit linked holding's `buyPrice`/`purchasedAt` → linked entry updates. Unlink (`walletId: null`) → `linkedEntryId` becomes `null`, wallet entry remains. Delete holding → both tombstoned; `undo()` restores both. Delete linked entry from wallet (`deleteEntry`) → entry tombstoned, holding stays live with `linkedEntryId: null`. |
| `src/lib/db/hooks.test.tsx` | `useGoldHoldings`, `useLinkedGoldHoldingsByEntryId`, `usePendingCount` | Live Dexie queries update reactively on add/edit/delete and exclude tombstones; `usePendingCount` counts dirty holdings. |
| `src/lib/sync/merge.test.ts`, `sync-engine.test.ts` | `mergeLedgers`, `runSync` | Syncing with a `schemaVersion: 1` Drive file upgrades to `schemaVersion: 2` and preserves local holdings. Two devices editing/deleting different holdings merge record-by-record with later `updatedAt` winning. |
| `src/lib/backup/json-backup.test.ts`, `import-ledger.test.ts`, `integrity.test.ts` | `parseLedgerJson`, `planImport`, `importLedger`, `validateLedgerIntegrity` | v1 JSON backup imports with `goldHoldings: []`; v2 JSON backup round-trips holdings + linked entries; CSV Replace import leaves existing local `goldHoldings` intact; broken `linkedEntryId` fails integrity check. |
| `src/lib/gold/price-cache.test.ts`, `use-gold-prices.test.tsx` | `goldPriceCache`, `useLatestGoldPrice` | Fresh fetch writes cache and returns live snapshot; network error after prior fetch returns cached snapshot with `isOfflineFallback: true`; corrupt cache JSON is ignored safely. |

## Done when

- **DW1:** Dexie v2 stores `goldHoldings` and upgrades existing v1 databases without data loss.
- **DW2:** `LedgerRepo` enforces IDR-only active wallet links, rejects future `purchasedAt`, syncs edits and Undo deletes across holding + linked expense, and unlinks cleanly when the expense is deleted from the wallet.
- **DW3:** Drive sync and JSON backup read `schemaVersion: 1` and write `schemaVersion: 2` with per-record `goldHoldings` merge, while CSV imports never delete gold holdings.
- **DW4:** `useLatestGoldPrice()` fetches through `AppServices.goldPrices`, caches the latest snapshot per device, and serves it offline.
- **DW5:** `npm test` and `npm run typecheck` pass.
