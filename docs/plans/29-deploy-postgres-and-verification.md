# 29 · Deployment docs, `.env.example` and VPS Postgres verification guide

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** `.env.example` and `docs/setup/deploy.md` document every new runtime environment variable, the VPS `postgres` container connection on the `internet` network, automatic Drizzle startup migrations, local development with `compose.dev.yaml`, and end-to-end verification checks for `/api/gold-prices/latest`, cronjob logs, and optional manual refreshes.

**Prerequisites:** [16](16-deploy-docker-tunnel.md) (initial Docker & tunnel deploy guide), [23](23-gold-price-server-cron-and-db.md)–[28](28-gold-holding-overlay-and-wallet-link.md).

**Ends when:** `.env.example` lists all server and client variables clearly, `docs/setup/deploy.md` reflects the hybrid Postgres + Drive architecture with accurate commands and troubleshooting rows, and a fresh Docker build + compose boot passes all checks.

## Starting point

- `.env.example` currently documents only `VITE_GOOGLE_CLIENT_ID` (build-time public Google OAuth client ID).
- `docs/setup/deploy.md` currently states that the Nitro server only sends static files and needs no `.env` or database on the VPS.
- `compose.yaml` (updated in step 23) loads `.env` via `env_file: [.env]` on the external `internet` network, where the existing VPS `postgres` container runs.

Files to modify:

| Path | Change |
|---|---|
| `.env.example` | **modify**: add `DATABASE_URL` (local dev example + VPS `postgres:5432` comment), optional `SOURCE_BASE_URL`, optional `GOLD_REFRESH_SECRET`, and optional `GOLD_PRICE_CRON_DISABLED` |
| `docs/setup/deploy.md` | **modify**: update overview to explain hybrid storage (public gold price snapshots in VPS Postgres; personal ledgers & gold holdings in Google Drive per ADR-0006/0007), add VPS database creation & `.env` setup, add local dev Postgres command (`compose.dev.yaml`), add curl & log verification checks for `/api/gold-prices/latest` and migrations/cron, and add Postgres/scraper troubleshooting entries |

## Design

1. **`.env.example` template.** Keep the distinction between build-time (`VITE_*`) and server runtime variables explicit:

```dotenv
# Copy to .env.local (ignored by git) for local development, or to .env next
# to compose.yaml on the VPS (docs/setup/deploy.md).

# Public OAuth client ID baked into the browser bundle at build time (GitHub repo variable).
VITE_GOOGLE_CLIENT_ID=

# Server runtime — PostgreSQL connection string for public gold price snapshots (ADR-0006).
# Local dev (compose.dev.yaml):
DATABASE_URL=postgres://treasury:treasury@127.0.0.1:5432/treasury
# VPS (existing `postgres` container on the `internet` Docker network):
# DATABASE_URL=postgres://<user>:<password>@postgres:5432/treasury

# Optional: override the upstream gold price source (defaults to https://harga-emas.org).
# SOURCE_BASE_URL=https://harga-emas.org

# Optional: set a strong random token to enable POST /api/gold-prices/refresh.
# Leave unset to keep the manual refresh endpoint disabled (returns 404).
# GOLD_REFRESH_SECRET=

# Optional: set to 1 to disable the in-process cronjob (e.g. during one-off debugging).
# GOLD_PRICE_CRON_DISABLED=1
```

2. **`docs/setup/deploy.md` updates.**
   - **Overview & Before you start:** note that personal wallets, entries, and gold holdings still live only on people's devices and in Google Drive, while the VPS uses the existing `postgres` container on the `internet` network strictly for public scraped gold price snapshots (Drizzle auto-migrates on boot; losing the table only requires re-seeding on next start).
   - **VPS `.env` setup (section 3):** document creating the `treasury` database in the existing `postgres` container (e.g. `docker exec -it postgres psql -U postgres -c "CREATE DATABASE treasury;"`) and adding `DATABASE_URL=postgres://<user>:<password>@postgres:5432/treasury` (plus optional `GOLD_REFRESH_SECRET`) to `~/treasury/.env` alongside `compose.yaml`.
   - **Verification checks (sections 4 & 6):**
     - `docker compose logs treasury` shows Drizzle migrations succeeded, initial cold-start seed (on first boot), and the `09:00 / 12:00 / 17:00 Asia/Jakarta` cron registered.
     - `curl -s https://treasury.bangmarcel.art/api/gold-prices/latest` returns `HTTP 200` JSON containing `retrievedAt`, `buy.antam`, `buy.ubs`, `buyBack.antam`, and `buyBack.ubs`.
     - If `GOLD_REFRESH_SECRET` is configured, `curl -s -X POST -H "Authorization: Bearer <secret>" https://treasury.bangmarcel.art/api/gold-prices/refresh` returns `200` and appends a fresh snapshot.
   - **Troubleshooting table:** add rows for:
     - `503 Gold prices are not available yet` (missing `DATABASE_URL`, `postgres` container not on `internet`, or upstream `harga-emas.org` blocked/down during cold-start seed).
     - `ECONNREFUSED` / `password authentication failed` on startup (check `DATABASE_URL`, confirm `postgres` container name on `internet` network).
     - `404` on `/api/gold-prices/refresh` (`GOLD_REFRESH_SECRET` not set in `.env`).

## Tests

No new automated tests are required for documentation changes. Run the full verification suite:

```bash
npm run typecheck && npm test && npm run build
```

**Manual check:** Build and run the Docker image locally against `compose.dev.yaml` Postgres:
1. `docker compose -f compose.dev.yaml up -d`
2. `docker build --build-arg VITE_GOOGLE_CLIENT_ID=<client-id> -t treasury:local .`
3. `docker run --rm --network host -e DATABASE_URL=postgres://treasury:treasury@127.0.0.1:5432/treasury treasury:local`
4. Verify logs show automatic Drizzle migration + cold-start seed, `curl -s http://127.0.0.1:3000/api/gold-prices/latest` returns `200` JSON, and opening `/gold` in the browser renders live Antam & UBS prices.

## Done when

- **DW1:** `.env.example` documents `DATABASE_URL` (local and VPS `postgres:5432` examples) and all optional gold scraper environment variables.
- **DW2:** `docs/setup/deploy.md` covers VPS `postgres` database setup on the `internet` network, `.env` configuration, startup migration/cron log verification, `/api/gold-prices/latest` curl checks, and troubleshooting.
- **DW3:** `npm run typecheck`, `npm test`, and `npm run build` pass, and the local Docker smoke test serves `/api/gold-prices/latest` cleanly.
