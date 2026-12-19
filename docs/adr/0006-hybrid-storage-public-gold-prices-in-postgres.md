# Hybrid storage: public gold price snapshots in Postgres, personal gold holdings local-first in Drive

Treasury adds PostgreSQL (via Drizzle ORM and `pg`) on the host exclusively for public **gold price snapshots** scraped from `harga-emas.org`. A person's own **gold holdings** remain in their **local copy** (IndexedDB/Dexie) and sync to their **Drive copy** (`treasury-data.json`, bumped to `schemaVersion: 2` with backwards-compatible reading of `schemaVersion: 1`) alongside wallets and entries, preserving ADR-0001 and ADR-0002.

## Why

- Market gold prices are shared public data that must be collected on a server schedule without exposing every user's browser to third-party scraping or CORS issues.
- Keeping personal gold holdings local-first and in Google Drive preserves Treasury's privacy boundary (the VPS never holds personal financial records or Google tokens), keeps offline-first PWA editing intact, and allows optional links between a gold holding and an IDR wallet expense entry inside one local Dexie transaction.

## Consequences

- The Nitro server connects to the VPS's existing `postgres` container on the `internet` Docker network using `DATABASE_URL` from `.env`, and serves read-only public price snapshots over `/api/gold-prices/latest`.
- The browser caches the latest `GoldPriceSnapshot` locally per device (never synced to Drive) so `/gold` continues to compute portfolio valuations offline.
- `LedgerDocument` moves to `schemaVersion: 2` by adding `goldHoldings`; existing `schemaVersion: 1` Drive files and JSON backups upgrade cleanly on read with `goldHoldings: []`.
- Storing personal holdings on the host later would require replacing browser-only Google authorization (ADR-0001).

## Considered options

- **Store user gold holdings in Postgres too**: would simplify cross-device sync for gold, but would break browser-only Google auth (ADR-0001), require user accounts and backups on the VPS, break offline writes, and split gold holdings away from Drive-backed wallets so optional wallet links could not live in one atomic store.
