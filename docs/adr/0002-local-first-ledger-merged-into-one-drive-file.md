# Local-first ledger, synced by per-record merge into one Drive file

The **local copy** of a ledger lives in IndexedDB (via Dexie), one database per Google account, and every screen reads and writes it directly so the app works offline. The **Drive copy** is a single JSON file (`treasury-data.json`) inside a `.treasury` folder that the app creates with the `drive.file` scope. Both are found by `appProperties` (`treasuryRole=folder|ledger`) rather than by name, so renaming or moving them does not break sync.

Sync downloads the Drive copy, merges it with the local copy **record by record** (wallets and entries matched by `id`; the higher `updatedAt` wins; deletes are tombstones with `deleted: true`), writes the winners locally and uploads the merged document when the local side had anything newer.

## Why

- Drive v3 has no `If-Match`/ETag precondition on `files.update`, so a whole-file "last upload wins" would silently drop edits from another device. A per-record merge is safe to repeat and tolerates the race between download and upload.
- One file keeps API usage tiny (one list, one download, one upload per sync) and 10,000 entries are only about 2–3 MB.

## Consequences

- Records are never hard-deleted while sync exists; tombstones stay in the file. Pruning them is deferred.
- Device clocks decide "newer". A device with a badly wrong clock can win conflicts it should lose; we accept this.
- The JSON backup format is the same document as the Drive copy.
