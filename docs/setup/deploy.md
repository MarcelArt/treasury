# Deploy Treasury on the VPS

Treasury runs at **`https://treasury.bangmarcel.art`** from one Docker container on the VPS. The container runs the Nitro Node server ([ADR-0005](../adr/0005-nitro-with-client-only-rendering.md)) in a hybrid storage setup ([ADR-0006](../adr/0006-hybrid-storage-public-gold-prices-in-postgres.md), [ADR-0007](../adr/0007-in-process-nitro-gold-price-cronjob.md)): every person's ledger — wallets, entries and gold holdings — still lives only on their devices and in their own Google Drive, while the VPS uses the existing `postgres` container on the `internet` network strictly for public scraped gold price snapshots (`gold_prices`). Drizzle runs SQL migrations automatically on boot and re-seeds when the table is empty, so losing the table only requires re-seeding on next start — nothing on the VPS needs a backup.

Releases are Docker images. Creating a version tag on GitHub builds the image and pushes it to Docker Hub; the VPS pulls it.

```
git tag v1.2.0 ──▶ GitHub Actions builds the image ──▶ Docker Hub: marcelaritonang/treasury:v1.2.0 and :latest ──▶ VPS pulls it
```

The container publishes no ports. It joins the existing Docker network **`internet`**, where the `cloudflared` container reaches it by name as `treasury:3000` (with a Cloudflare Tunnel providing HTTPS) and where `treasury` reaches the existing `postgres` container as `postgres:5432`.

```
phone ──HTTPS──▶ Cloudflare ──tunnel──▶ cloudflared ──internet network──▶ treasury:3000 ──internet network──▶ postgres:5432
```

> Dashboard labels below match GitHub, Docker Hub and Cloudflare as of December 2026. If a label has moved, look for the same field nearby.

## Before you start

You need:
- **The repository on GitHub**, with Actions enabled.
- **A Docker Hub account**, `marcelaritonang`.
- **The Google client ID** from [google-cloud.md](google-cloud.md), with `https://treasury.bangmarcel.art` among its **Authorized JavaScript origins**.

On the VPS:
- **Docker with Compose v2**: `docker compose version` prints a version.
- **An x86-64 machine**: `uname -m` prints `x86_64`. GitHub's runner builds the image for `linux/amd64` only (see [Troubleshooting](#troubleshooting) for ARM).
- **The `internet` network**: `docker network ls` lists `internet`.
- **Both `cloudflared` and `postgres` containers on that network**: `docker network inspect internet --format '{{range .Containers}}{{.Name}} {{end}}'` lists `cloudflared` (connected to a dashboard-managed tunnel) and `postgres` (reachable as `postgres:5432`).

## 1. Set up releases (once)

The workflow is [`.github/workflows/docker-publish.yml`](../../.github/workflows/docker-publish.yml). It needs a Docker Hub token and the client ID.

1. **Create a Docker Hub token.** On [hub.docker.com](https://hub.docker.com), open your avatar → **Account settings** → **Personal access tokens** → **Generate new token**.
   - **Description:** `treasury GitHub Actions`
   - **Access permissions:** **Read & Write**

   Click **Generate** and copy the token. Docker Hub shows it only once.
2. **Give it to GitHub.** In the repository on GitHub, open **Settings** → **Secrets and variables** → **Actions**.
   - On the **Secrets** tab, click **New repository secret**. **Name:** `DOCKERHUB_TOKEN`; **Secret:** the token. Click **Add secret**.
   - On the **Variables** tab, click **New repository variable**. **Name:** `VITE_GOOGLE_CLIENT_ID`; **Value:** the client ID. Click **Add variable**.

   The client ID is a **variable**, not a secret, because it is public: Vite writes it into the app's JavaScript at build time. That is also why it goes into the image build and not into the VPS's configuration.

## 2. Publish a release

1. On your laptop, tag the commit you want to release and push the tag:

   ```bash
   git tag v1.0.0
   ```

   ```bash
   git push origin v1.0.0
   ```

   Creating a release with a new tag on GitHub (**Releases** → **Draft a new release**) works too.
2. Open the repository's **Actions** tab. The **Publish Docker image** run takes a few minutes.
3. When it is green, Docker Hub has `marcelaritonang/treasury:v1.0.0`, and `marcelaritonang/treasury:latest` points to the same image.

Only tags shaped like `vMAJOR.MINOR.PATCH` start a build: `v1.0.0` does, `1.0.0`, `v1.0` and `v1.0.0-rc1` don't. Deleting a tag starts nothing.

The first push creates the repository on Docker Hub. Check its visibility under **Repositories** → **treasury** → **Settings**. If it is private, the VPS has to log in (step 3).

### Try the image before tagging (optional)

To check a build locally against PostgreSQL (the same local database used by `npm run dev` with `.env.local`), start `compose.dev.yaml` first:

```bash
docker compose -f compose.dev.yaml up -d
```

This runs PostgreSQL 17 on `127.0.0.1:5432` with `DATABASE_URL=postgres://treasury:treasury@127.0.0.1:5432/treasury`. Then build and run the image against it:

```bash
docker build --build-arg VITE_GOOGLE_CLIENT_ID=<client ID> -t treasury:local .
```

```bash
docker run --rm --network host -e DATABASE_URL=postgres://treasury:treasury@127.0.0.1:5432/treasury treasury:local
```

Watch the startup logs for the automatic Drizzle migration, cold-start seed, and cron registration, then verify the gold price API:

```bash
curl -s http://127.0.0.1:3000/api/gold-prices/latest
```

Then open `http://localhost:3000` (screens without a session such as `/signin` and `/privacy` load immediately, and `/gold` renders live Antam and UBS prices once signed in). Without `DATABASE_URL`, static routes still load while `/api/gold-prices/latest` returns `503`.

## 3. First deploy on the VPS

The VPS needs `compose.yaml` and a `.env` file alongside it, not the repository.

1. Make a folder for it:

   ```bash
   mkdir -p ~/treasury && cd ~/treasury
   ```

2. Copy `compose.yaml` into it, for example from your laptop:

   ```bash
   scp compose.yaml <user>@<vps>:~/treasury/
   ```

3. Create the `treasury` database in the existing `postgres` container (once):

   ```bash
   docker exec -it postgres psql -U postgres -c "CREATE DATABASE treasury;"
   ```

   If you prefer a dedicated Postgres role instead of `postgres`, create the role and grant it access to `treasury`.

4. Create `~/treasury/.env` next to `compose.yaml` (never commit it; see [`.env.example`](../../.env.example) for all options):

   ```dotenv
   DATABASE_URL=postgres://<user>:<password>@postgres:5432/treasury
   # Optional: set a strong random token to enable POST /api/gold-prices/refresh
   # GOLD_REFRESH_SECRET=
   ```

   `compose.yaml` loads this file with `env_file: [.env]`. On startup, the Nitro server applies Drizzle SQL migrations bundled in `/app/drizzle`, seeds one gold price snapshot if `gold_prices` is empty, and schedules scrapes at `09:00`, `12:00` and `17:00` `Asia/Jakarta` (WIB).

5. Only if the Docker Hub repository is private: log in once, with a separate **Read-only** token from step 1.1:

   ```bash
   docker login -u marcelaritonang
   ```

6. Pull the image and start the container:

   ```bash
   docker compose pull && docker compose up -d
   ```

   This runs the latest release. To run a specific one instead, see [Roll back](#roll-back).

## 4. Check it from the VPS

1. The container is up and, after about 30 seconds, healthy:

   ```bash
   docker compose ps
   ```

   `STATUS` reads `Up … (healthy)`. The health check fetches `/manifest.webmanifest` inside the container every 30 seconds.

2. It runs the release you expect:

   ```bash
   docker inspect treasury --format '{{index .Config.Labels "org.opencontainers.image.version"}}'
   ```

   It prints the tag, for example `v1.0.0`.

3. Startup migrations, cold-start seeding and the cronjob succeeded:

   ```bash
   docker compose logs treasury
   ```

   Look for `[gold-prices] Running database migrations...`, `[gold-prices] Cold-start seeded snapshot #…` (on first boot, or `Existing gold price snapshot found; skipping cold-start seed` on restarts), and `[gold-prices] Scheduled cronjob "0 9,12,17 * * *" (Asia/Jakarta)`.

4. The tunnel's side of the network can reach both the app and the gold price API. These run curl in a throwaway container on the same network:

   ```bash
   docker run --rm --network internet curlimages/curl -sI http://treasury:3000/
   ```

   The first line is `HTTP/1.1 200`.

   ```bash
   docker run --rm --network internet curlimages/curl -s http://treasury:3000/api/gold-prices/latest
   ```

   It returns JSON containing `retrievedAt`, `buy.antam`, `buy.ubs`, `buyBack.antam` and `buyBack.ubs`.

## 5. Add the hostname in Cloudflare

1. In the Cloudflare dashboard, go to **Networking › Tunnels** and select the tunnel that the `cloudflared` container runs.
2. On the **Routes** tab, select **Add route**, then **Published application**. (Older dashboards call these routes **Public hostnames**, under **Zero Trust › Networks › Tunnels**; the fields are the same.)
3. Fill in:

   | Field | Value |
   |---|---|
   | Subdomain | `treasury` |
   | Domain | `bangmarcel.art` |
   | Path | leave empty |
   | Service URL | `http://treasury:3000` |

4. Select **Add route**. Cloudflare creates the DNS record for `treasury.bangmarcel.art` itself.

Leave TLS to Cloudflare's edge (HTTPS is automatic) and leave caching at its defaults. The app sends `cache-control: no-cache` for `/sw.js`, and Cloudflare honours it, so phones always see a new version.

**Leave Rocket Loader off** for this zone (**Speed › Settings › Content Optimization › Rocket Loader**), or turn it off for this hostname with a configuration rule. Rocket Loader rewrites how scripts load, which breaks hydration and the service worker. The same goes for any other feature that rewrites the page's HTML or scripts.

If the tunnel is ever **locally managed** (a `config.yml` instead of the dashboard), the same route is this ingress rule, above the final catch-all:

```yaml
ingress:
  - hostname: treasury.bangmarcel.art
    service: http://treasury:3000
```

## 6. Check it from a laptop

1. The page carries the header that lets Google's sign-in popup report back (ADR-0001):

   ```bash
   curl -sI https://treasury.bangmarcel.art/ | grep -i cross-origin-opener-policy
   ```

   It prints `cross-origin-opener-policy: same-origin-allow-popups`.

2. The service worker is never cached:

   ```bash
   curl -sI https://treasury.bangmarcel.art/sw.js | grep -i cache-control
   ```

   It prints `cache-control: no-cache`.

3. The public gold price endpoint returns the latest snapshot:

   ```bash
   curl -s https://treasury.bangmarcel.art/api/gold-prices/latest
   ```

   It returns `HTTP 200` JSON with `retrievedAt`, `buy.antam`, `buy.ubs`, `buyBack.antam` and `buyBack.ubs` (cached with `cache-control: public, max-age=300`).

4. *(Optional)* If `GOLD_REFRESH_SECRET` is configured in `~/treasury/.env`, verify manual refresh:

   ```bash
   curl -s -X POST -H "Authorization: Bearer <secret>" https://treasury.bangmarcel.art/api/gold-prices/refresh
   ```

   It returns `200` with the newly scraped snapshot JSON and appends a fresh row to `gold_prices`.

5. Open `https://treasury.bangmarcel.art/privacy` in a browser. It loads without signing in.

Then publish the Google project, so that people other than the test users can sign in: [google-cloud.md › Going to production](google-cloud.md#going-to-production).

## Update

1. Publish a new release (step 2) and wait for its run to go green.
2. On the VPS, in `~/treasury`:

   ```bash
   docker compose pull && docker compose up -d
   ```

Compose replaces the container only when the image changed; the site is unreachable for the few seconds the new one takes to start. Phones that have the app open get the **Update available** toast and load the new version when it is tapped.

If `.env` pins a release (see below), change `TREASURY_TAG` to the new tag first, or remove the line to follow `latest` again.

Each update leaves the previous image behind, untagged. Remove those now and then:

```bash
docker image prune -f
```

## Roll back

Pin the last release that worked. In `~/treasury`, add a `TREASURY_TAG` line to `.env` next to `compose.yaml` (keeping `DATABASE_URL` and any other runtime settings):

```
TREASURY_TAG=v1.0.0
```

Then pull and restart:

```bash
docker compose pull && docker compose up -d
```

The tags are listed on Docker Hub under **Repositories** → **treasury** → **Tags**, and under the repository's tags on GitHub. While `.env` pins a tag, new releases don't reach the VPS: remove the line (or change it) to move on.

## Logs

```bash
docker compose logs -f treasury
```

The server logs that it is listening, `[gold-prices]` startup migrations, cold-start seeding and scheduled scrapes, and any errors. Personal ledger data and Google tokens never reach it.

## Troubleshooting

| What you see | Cause and fix |
|---|---|
| No **Publish Docker image** run after pushing a tag | The tag isn't shaped like `v1.2.3`, or it was pushed by another workflow with its built-in token, which GitHub doesn't let start workflows. Push a tag such as `v1.0.1` yourself. |
| The run fails at **Log in to Docker Hub** | The `DOCKERHUB_TOKEN` secret is missing, mistyped, expired or revoked. Generate a new **Read & Write** token and replace the secret (step 1). |
| The run fails with `VITE_GOOGLE_CLIENT_ID build arg is required` | The `VITE_GOOGLE_CLIENT_ID` repository variable is missing or empty, or was added as a secret. Add it on the **Variables** tab, then re-run the failed job. |
| The run fails at **Build and push** with `denied` or `insufficient scopes` | The token is **Read-only**. It needs **Read & Write**. |
| `pull access denied for marcelaritonang/treasury` | No release has been published yet, or the Docker Hub repository is private and the VPS isn't logged in (step 3). |
| `manifest unknown` when pulling | `TREASURY_TAG` in `.env` names a tag that was never published. Check the tags on Docker Hub. |
| `no matching manifest for linux/arm64` | The VPS is ARM. Build for both: add a `docker/setup-qemu-action` step before Buildx, and `platforms: linux/amd64,linux/arm64` to **Build and push**. The build gets several times slower. |
| `network internet declared as external, but could not be found` | The `internet` network doesn't exist on this machine. Create it with `docker network create internet` and attach the `cloudflared` container to it, or check that you are on the VPS. |
| Cloudflare shows **Error 1033** or **502 Bad Gateway** | The tunnel can't reach `treasury:3000`. Check that `docker compose ps` shows the container running, that the curl check in step 4 works, and that the route's Service URL is exactly `http://treasury:3000`. |
| `Error 400: origin_mismatch` in the Google popup | `https://treasury.bangmarcel.art` is missing from the client's **Authorized JavaScript origins** ([google-cloud.md](google-cloud.md), step 6). |
| A blank Google popup that closes without signing in | The COOP header is missing. Run the first check in step 6; if it prints nothing, a Cloudflare rule is stripping response headers. |
| `503 Gold prices are not available yet` from `/api/gold-prices/latest` | `DATABASE_URL` is missing in `.env`, the `postgres` container is not on the `internet` network, or `harga-emas.org` was unreachable/blocked during cold-start seeding. Check `docker compose logs treasury` for `[gold-prices]` errors. |
| `ECONNREFUSED` or `password authentication failed` on startup | Check `DATABASE_URL` in `~/treasury/.env` (host, username, password and database name), confirm the `postgres` container is running on the `internet` network (`docker network inspect internet`), and ensure the `treasury` database exists. |
| `404` on `POST /api/gold-prices/refresh` | `GOLD_REFRESH_SECRET` is not set in `~/treasury/.env`. The endpoint stays disabled until a secret is configured and the container is recreated with `docker compose up -d`. |
| `502 Failed to refresh gold prices` on `POST /api/gold-prices/refresh` | Upstream `harga-emas.org` timed out, returned a non-2xx status, or changed its HTML table markup. Check `docker compose logs treasury` for the underlying scrape error; `/api/gold-prices/latest` continues serving the previous snapshot. |
