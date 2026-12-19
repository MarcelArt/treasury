# In-process Nitro cronjob scraping `harga-emas.org` directly into Postgres

Instead of running a separate scraper container (`aqua-regia`) posting over HTTP to a separate Go API (`aimas`), Treasury runs the `harga-emas.org` Cheerio scraper directly inside the Nitro Node server via a server plugin. On startup, the plugin runs Drizzle SQL migrations, seeds a snapshot immediately if `gold_prices` is empty, and schedules recurring scrapes at 09:00, 12:00 and 17:00 `Asia/Jakarta` (WIB), appending each snapshot as a new row in Postgres.

## Why

- Treasury already runs a single long-lived Nitro container on the VPS (`compose.yaml`, ADR-0005), so an in-process scheduler avoids maintaining a second Docker image, service, secret exchange and deployment pipeline.
- Writing directly to Postgres via Drizzle removes the intermediary HTTP API hop and reuses the same schema and connection pool as `/api/gold-prices/latest`.
- Explicit `Asia/Jakarta` timezone scheduling prevents UTC drift in Alpine containers, and cold-start seeding guarantees fresh deployments have data before the next scheduled tick.

## Consequences

- `Dockerfile` copies the generated `drizzle/` SQL migrations folder into the runtime image so `docker compose pull && docker compose up -d` applies schema changes automatically on boot.
- Transient upstream scrape errors retry with backoff and log without crashing Nitro; `/api/gold-prices/latest` continues serving the previous snapshot.
- An optional `POST /api/gold-prices/refresh` endpoint (active only when `GOLD_REFRESH_SECRET` is configured) allows manual out-of-schedule refreshes.
- This design assumes a single Treasury container instance. If Treasury is ever scaled horizontally to multiple replicas, move the cronjob to a dedicated worker container or guard each tick with a Postgres advisory lock.

## Considered options

- **Separate worker container alongside Nitro**: cleaner if scaling Nitro horizontally, but unnecessary operational overhead for a single-container VPS deployment.
- **Overwriting a single "latest" row**: slightly smaller table, but discards historical snapshots (~1,100 rows/year) that enable future price history charts at negligible storage cost.
