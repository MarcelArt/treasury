# 13 · Drive sync

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** the local copy syncs with a **Drive copy** at `My Drive › .treasury › treasury-data.json`. The sync merges **entry by entry**: the newest `updatedAt` wins, and tombstones carry deletes ([ADR-0002](../adr/0002-local-first-ledger-merged-into-one-drive-file.md)).

Sync runs:
- when the app opens
- every **5 minutes** while changes are waiting
- when the connection comes back
- when the app goes to the background
- from **Sync now**

Each of these runs only while a valid token exists. Without one, the indicator becomes **Reconnect Drive**. The app never opens the Google popup by itself ([ADR-0001](../adr/0001-browser-only-google-authorization.md)).

Sign-out syncs first. The setup guide gains a "How your data is stored in Drive" section.

**Prerequisites:** [03](03-app-shell-i18n-theme.md) (shell), [05](05-local-ledger-storage.md) (`LedgerDb`, `dirty`, `SyncMeta`, `snapshot()`), [06](06-google-sign-in.md) (`DriveClient`, `sessionStore`, `useSession().reconnect`, `registerBeforeSignOut`), and [08](08-entries.md) (the manual checks create wallets and entries through the UI). Steps 09–12 are optional for this step.

**Ends when:** two browsers signed in to the same Google account converge on the same ledger, offline edits sync once the connection is back, and every failure mode shows a clear state.

## Starting point

- `src/lib/google/drive-client.ts` (step 06) has only `getAbout` and the typed errors `DriveAuthError`, `DriveRateLimitError`, `DriveNotFoundError`, `DriveOfflineError` and `DriveError`. `src/test/fakes/fake-drive.ts` fakes `getAbout`.
- `SyncMeta` in `meta` (key `'sync'`) has `driveFolderId`, `driveFileId`, `remoteVersion` and `lastSyncedAt`. `LedgerRepo.snapshot()` and `pendingCount()` exist, and `usePendingCount()` is a live hook (step 05).
- `ledgerDocumentSchema` and `toLedgerDocument` come from step 04. The JSON written to Drive is exactly a `LedgerDocument`.
- Verified Drive v3 facts (see the [research notes in the index](00-README.md#verified-platform-facts)):
  - **Create:** `POST https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`, with a `multipart/related` body (JSON metadata part, then the content part). This works for files up to 5 MB.
  - **Update:** `PATCH https://www.googleapis.com/upload/drive/v3/files/{id}?uploadType=media`.
  - **Download:** `GET https://www.googleapis.com/drive/v3/files/{id}?alt=media`.
  - **Find:** `GET https://www.googleapis.com/drive/v3/files?q=…&fields=files(id,version,modifiedTime)&orderBy=modifiedTime desc`. With `drive.file`, this only sees files the app created.
  - **`version`** is a monotonically increasing number, returned as a string. **There is no `If-Match`/ETag**, so concurrent writers race; the per-entry merge makes that race safe.
  - **Quota:** list costs 100 units, get 5, create/update 50 and download 200, against 325,000 units per minute per user. Back off on 403 rate-limit errors and on 429.

Files:

| Path | Change |
|---|---|
| `src/lib/google/drive-client.ts` | **modify**: file operations |
| `src/lib/sync/merge.ts` | **new**: `mergeLedgers()` |
| `src/lib/sync/sync-engine.ts` | **new**: `runSync()`, `SyncRemoteFormatError` |
| `src/lib/sync/sync-controller.ts` | **new**: `createSyncController()`, `SyncState`, `SyncPhase` |
| `src/features/sync/SyncProvider.tsx` | **new**: `SyncProvider`, `useSync()` |
| `src/features/sync/SyncIndicator.tsx`, `SyncSection.tsx` | **new** |
| `src/routes/_app.tsx` | **modify**: wrap `AppShell` in `SyncProvider` |
| `src/features/shell/AppShell.tsx` | **modify**: show `SyncIndicator` (header on phone, side-nav footer on tablet) |
| `src/features/settings/SettingsScreen.tsx` | **modify**: add `SyncSection` |
| `src/test/fakes/fake-drive.ts` | **modify**: in-memory files with versions, trash, failure injection and hooks |
| `src/lib/i18n/messages.{en,id}.ts` | **modify**: `sync` section |
| `docs/setup/google-cloud.md` | **modify**: "How your data is stored in Drive" |

## Design

1. **Drive file operations.** Files are found by `appProperties`, never by name, so renaming or moving them doesn't break sync.

```ts
// src/lib/google/drive-client.ts (modify)
export const LEDGER_FILE_NAME = 'treasury-data.json'
export const FOLDER_NAME = '.treasury'
export interface DriveFileInfo { id: string; version: string; createdTime: string; modifiedTime: string }

export interface DriveClient {
  getAbout(): Promise<DriveUser>
  findByRole(role: 'folder' | 'ledger'): Promise<DriveFileInfo[]>
  // q = "appProperties has { key='treasuryRole' and value='<role>' } and trashed = false"
  createFolder(): Promise<DriveFileInfo>
  // POST /drive/v3/files  { name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder', appProperties: { treasuryRole: 'folder' } }
  createLedgerFile(folderId: string, body: string): Promise<DriveFileInfo>
  // multipart: metadata { name: LEDGER_FILE_NAME, mimeType: 'application/json', parents: [folderId], appProperties: { treasuryRole: 'ledger' } }
  updateLedgerFile(fileId: string, body: string): Promise<DriveFileInfo>
  downloadFile(fileId: string): Promise<string>
  getFileInfo(fileId: string): Promise<DriveFileInfo & { trashed: boolean }>
}
```

   Every call asks for `fields=id,version,modifiedTime` (plus `trashed` where needed), because Drive returns only `id`, `name` and `mimeType` by default. Build the multipart body with a random boundary:

```ts
const boundary = `treasury-${crypto.randomUUID()}`
const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
             `--${boundary}\r\nContent-Type: application/json\r\n\r\n${content}\r\n--${boundary}--`
// headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }
```

2. **Merge.** This is a pure function.

```ts
// src/lib/sync/merge.ts (new)
export interface MergeResult {
  merged: LedgerSnapshot          // what the Drive copy should contain
  applyLocally: LedgerSnapshot    // remote records that are new to, or newer than, the local copy
  needsUpload: boolean            // local has a record the remote lacks or that is newer than the remote's
}
export function mergeLedgers(local: LedgerSnapshot, remote: LedgerSnapshot): MergeResult
// Per id (wallets and entries separately):
//   only local            → merged ← local,  needsUpload
//   only remote           → merged ← remote, applyLocally
//   both, local newer      → merged ← local,  needsUpload            (compare Date.parse(updatedAt))
//   both, remote newer     → merged ← remote, applyLocally
//   both, equal timestamps → identical? nothing : remote wins (deterministic), applyLocally
```

3. **Engine.** `runSync` runs one complete sync. It is serialized per account with the Web Locks API when the browser has it, so two tabs never sync at once.

```ts
// src/lib/sync/sync-engine.ts (new)
export interface SyncResult { uploaded: boolean; createdFile: boolean; appliedLocally: number }
export class SyncRemoteFormatError extends Error {}

export async function runSync(deps: { db: LedgerDb; drive: DriveClient; accountId: string; clock: () => string }): Promise<SyncResult> {
  const work = () => syncOnce(deps, /* attempt */ 1)
  return navigator.locks ? navigator.locks.request(`treasury-sync:${deps.accountId}`, work) : work()
}
```

   `syncOnce` performs these steps, in this order:
   1. **Find the file.** `candidates = drive.findByRole('ledger')`, oldest first (`createdTime`, then id). Take the oldest: every device then picks the same file, so two devices that each created one on their first sync still converge (preferring `meta.driveFileId` would keep each on its own file). If there is none, the remote is `EMPTY_SNAPSHOT`.
   2. **Download** (if found). `ledgerDocumentSchema.parse(JSON.parse(await drive.downloadFile(id)))`. If parsing fails, throw `SyncRemoteFormatError` and **never upload over it**. The UI then says "The Drive file isn't a Treasury ledger. Move it out of the `.treasury` folder or delete it."
   3. **Read local.** `local = repo.snapshot()`. Keep the `updatedAt` of every local row (`seen: Map<id, updatedAt>`).
   4. **Merge.** `r = mergeLedgers(local, remote)`.
   5. **Apply remote winners locally** in one `rw` transaction: `put({ ...record, dirty: 0 })`, **only if** the local row's `updatedAt` still equals `seen.get(id)` (or the row is absent). An edit made during the sync is kept and stays dirty.
   6. **Upload**, if `r.needsUpload` or no file exists:
      - **Existing file:** `getFileInfo(id)`. If `version` differs from the version found in step 1 and `attempt === 1`, start again from step 1 with `attempt 2`. If it was trashed, treat it as missing. Then `updateLedgerFile`, which falls back to create on `DriveNotFoundError`.
      - **Missing file:** `folderId = (findByRole('folder'))[0]?.id ?? (await createFolder()).id`, then `createLedgerFile(folderId, body)`.
      - The body is `JSON.stringify(toLedgerDocument(r.merged, clock()))`.
   7. **Clear dirty flags** in one `rw` transaction: for each `dirty: 1` row whose `updatedAt` equals the merged record's `updatedAt`, set `dirty: 0`.
   8. **Save meta:** `driveFolderId` (when known), `driveFileId`, `remoteVersion` and `lastSyncedAt = clock()`.

4. **Controller.** This decides *when* to sync. It never requests tokens.

```ts
// src/lib/sync/sync-controller.ts (new)
export type SyncPhase = 'idle' | 'syncing' | 'offline' | 'needs-reconnect' | 'error'
export interface SyncState { phase: SyncPhase; lastSyncedAt: string | null; error: 'rate-limited' | 'remote-format' | 'unknown' | null }
export type SyncTrigger = 'open' | 'interval' | 'online' | 'hidden' | 'manual'

export function createSyncController(deps: {
  run: () => Promise<SyncResult>
  hasValidToken: () => boolean
  isOnline: () => boolean
  pendingCount: () => Promise<number>
  onAuthExpired: () => void              // clears the stored token
  initialLastSyncedAt: string | null
  intervalMs?: number                    // default 5 * 60_000
  setTimer?: typeof setTimeout; clearTimer?: typeof clearTimeout
}): {
  start(): void                          // trigger('open'), interval, window 'online'/'offline', document 'visibilitychange'
  stop(): void
  trigger(reason: SyncTrigger): Promise<void>
  getState(): SyncState
  subscribe(listener: () => void): () => void
}
```

   The trigger rules, in order:

   | Situation | What happens |
   |---|---|
   | Already syncing | Remember one follow-up run and return. |
   | Offline | Phase becomes `offline`; no request is made. |
   | No valid token | Phase becomes `needs-reconnect`; no request is made. |
   | Trigger is `interval` or `hidden` and `pendingCount()` is 0 | Skip. |
   | Trigger is `open`, `online` or `manual` | Always sync, which also pulls other devices' changes. |

   When the run fails:

   | Error | Result |
   |---|---|
   | `DriveAuthError` | `onAuthExpired()` and phase `needs-reconnect` |
   | `DriveOfflineError` | phase `offline` |
   | `DriveRateLimitError` | `error: 'rate-limited'`, retry after 30 s, 60 s, 120 s … capped at 15 min |
   | `SyncRemoteFormatError` | `error: 'remote-format'`, no automatic retry |
   | anything else | `error: 'unknown'` |

   On success the phase is `idle`, `lastSyncedAt` is updated, and the backoff resets.

5. **React wiring.** `SyncProvider` lives in `_app`, inside `SessionProvider` and `LedgerProvider`. It creates one controller per account, calls `start()` in an effect and `stop()` on cleanup.
   - `useSync()` returns `{ state, pending, syncNow, trigger }`, with `pending` taken from `usePendingCount()`. `trigger` is the controller's, and never opens a popup; step 14 uses it after imports.
   - `syncNow` is used **only from click handlers**. If there is no valid token it first awaits `session.reconnect()`, which opens the GIS popup with `login_hint`. Then it calls `trigger('manual')`.
   - It also registers the sign-out hook:

```ts
useEffect(() => session.registerBeforeSignOut(async () => {
  if ((await repo.pendingCount()) > 0 && sessionStore.isTokenValid() && navigator.onLine) await controller.trigger('manual')
  const pending = await repo.pendingCount()
  return { ok: pending === 0, pending }
}), [session, repo, controller])
```

6. **What the person sees.** `SyncIndicator` (compact) and `SyncSection` in Settings (full) show these states:

   | State | Indicator | Settings section |
   |---|---|---|
   | `syncing` | spinner "Syncing…" | same |
   | `idle`, pending 0 | "Synced · 5 min ago" (`Intl.RelativeTimeFormat`) | the last-synced time + Sync now |
   | `idle`, pending > 0 | "3 changes waiting" | + Sync now |
   | `offline` | "Offline · 3 waiting" | "Changes are saved on this device and will sync when you're online." |
   | `needs-reconnect` | **Reconnect Drive** button | explains the hourly Google limit |
   | `error: rate-limited` | "Drive is busy, retrying" | Retry |
   | `error: remote-format` | "Drive file problem" | the instructions from step 3.2 |

   The Settings section also shows where the data lives: "My Drive › .treasury › treasury-data.json".

7. **Guide.** In `docs/setup/google-cloud.md`, fill in "How your data is stored in Drive". It covers:
   - The folder and file name, and that the app finds them by a hidden tag, so renaming them is fine.
   - Trashing the folder makes the app recreate it from the device's copy at the next sync.
   - The app can't see any other Drive files (`drive.file`).
   - The hourly Reconnect button.
   - Removing access entirely: myaccount.google.com → Security → Third-party connections.

## Tests

`src/test/fakes/fake-drive.ts` (**modify**) keeps an in-memory map of files:

```ts
{ id, name, parents, appProperties, content, version: number, trashed, modifiedTime }
```

It also has:
- `fail(next: Error)` to make the next call fail
- `onBeforeUpload?: () => Promise<void>`, used to simulate a local edit while syncing
- `bumpVersion(id, content?)`, used to simulate another device writing
- a `calls` log

| File | Setup → action → expected |
|---|---|
| `src/lib/sync/merge.test.ts` (**new**) | Pure cases: only-local (`needsUpload`), only-remote (`applyLocally`), local newer, remote newer, equal but different (remote wins), equal and identical (no-op), and a tombstone newer than an edit (the delete wins). Wallets and entries are both covered. |
| `src/lib/sync/sync-engine.test.ts` (**new**; two `LedgerDb`s, "A" and "B", sharing one `FakeDrive`, each with its own clock) | (a) **First sync on A:** creates the `.treasury` folder and `treasury-data.json` with `appProperties`; the content parses as a `LedgerDocument` equal to A's snapshot; A's `pendingCount()` is 0; meta is filled in. (b) **New device:** B (empty) syncs → B's snapshot equals A's, and `uploaded === false`. (c) **Conflict:** A edits entry X at t1 and B edits X at t2 > t1. A syncs, then B, then A again → X has B's description on both devices and in the file. (d) **Delete propagates:** A deletes Y and syncs, B syncs → Y is tombstoned in B. (e) **Edit during sync:** `onBeforeUpload` edits X in A → after the sync, X in A keeps the new text and is `dirty: 1`. (f) **Race:** `bumpVersion` with a remote change before the upload check → the engine downloads again, and the final file contains both the remote change and A's change. (g) **Trashed:** mark the file and folder trashed → the next A sync creates new ones that contain all of A's data. (h) **Corrupt remote:** content `"hello"` → `SyncRemoteFormatError`, and `updateLedgerFile` is never called. (i) **Renamed file:** rename it to `x.json` → it is still found and updated, and no duplicate is created. |
| `src/lib/sync/sync-controller.test.ts` (**new**; `vi.useFakeTimers()`, stubbed deps) | (a) `start()` runs once (`open`). (b) Interval tick with pending 0 → no run; with pending 2 → a run. (c) No valid token → phase `needs-reconnect` and `run` is not called. (d) Offline → phase `offline`. (e) Two `trigger('manual')` calls during one run → exactly one follow-up run. (f) `run` rejects with `DriveAuthError` → `onAuthExpired` is called and phase is `needs-reconnect`. (g) A rate-limit error → retries at 30 s, then 60 s, and the backoff resets after a success. (h) `visibilitychange` to hidden with pending > 0 → a run. |
| `src/features/sync/SyncIndicator.test.tsx` (**new**) | Each row of the table renders its text, in English and Indonesian. In `needs-reconnect`, clicking **Reconnect Drive** calls `session.reconnect` and then `trigger('manual')` in that order. |
| `src/features/auth/SignOutDialog.test.tsx` (**modify**) | With the real `SyncProvider`, pending 2 and a `FakeDrive` that fails with `DriveOfflineError` → the "2 changes aren't in Drive yet" warning. With a working drive → the dialog signs out without a warning, and the file contains the changes. |

```bash
npm test
```

**Manual checks** (real Google client, `npm run dev`):
1. Sign in, add a wallet and two entries, and tap **Sync now**. In drive.google.com, `My Drive › .treasury › treasury-data.json` exists. Download it: it lists the wallet and entries.
2. Open the app in a second browser profile with the same account. After sign-in it shows the same data with no manual action.
3. In profile 2, switch DevTools to Offline, add an entry, and confirm the indicator reads "Offline · 1 waiting". Go back online: within a few seconds it syncs, and profile 1 gets the entry after **Sync now**.
4. In DevTools → Application → Session Storage, delete `treasury.token`. The indicator shows **Reconnect Drive**. Tap it: the popup appears with the account preselected, and the app syncs.
5. Network tab: over 10 idle minutes with nothing pending, there are no Drive requests.

## Done when

1. The Drive copy is a single `LedgerDocument` at `.treasury/treasury-data.json`, found by `appProperties`, and it survives renaming, moving and trashing.
2. Syncs merge entry by entry, newest edit wins, deletes propagate, and an edit made during a sync is never lost.
3. Sync runs on open, every 5 minutes while changes are waiting, when the connection returns, when the app goes to the background, and from Sync now. It runs only with a valid token and never opens a popup without a tap.
4. The indicator and Settings show synced, waiting, syncing, offline, reconnect and error states, in both languages.
5. Sign-out syncs first and warns when changes are still waiting.
6. The guide explains where and how the data is stored.
7. `npm test` and `npm run typecheck` pass.
