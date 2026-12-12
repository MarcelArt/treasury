# 16 · Deploy: Docker on the VPS, Cloudflare tunnel, privacy page, production publishing

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:**
- Treasury runs at **`https://treasury.bangmarcel.art`** from a Docker container on the owner's VPS. The container runs the Nitro Node server ([ADR-0005](../adr/0005-nitro-with-client-only-rendering.md)).
- It joins the existing external Docker network **`internet`**, publishes no ports, and is reached through a Cloudflare tunnel whose public hostname is managed in the **Cloudflare dashboard**. The image is built on the VPS.
- A public, bilingual **`/privacy`** page exists.
- The Google project is moved to **In production**.
- `docs/setup/deploy.md` and the production section of `docs/setup/google-cloud.md` explain every step.

**Prerequisites:** all of [01](01-design-direction.md)–[15](15-offline-pwa.md). It needs the build pipeline from 15 and the guide and COOP header from 06, and its end-to-end checks exercise every feature.

**Ends when:** a real phone can open `https://treasury.bangmarcel.art`, sign in, record entries, sync to Drive, install the app, and reopen it offline.

## Starting point

- `npm run build` (step 15) runs `vite build && node scripts/build-sw.mjs` and outputs `.output/`. The server starts with `node .output/server/index.mjs`. The README says the Nitro output is self-contained, with dependencies bundled into `.output/server`.
- `VITE_GOOGLE_CLIENT_ID` is read **at build time** (step 06). Inside Docker it must be a build argument.
- `.gitignore` ignores `.env`, `.output`, `node_modules` and `*.local`. There is no `Dockerfile`, `.dockerignore` or `compose.yaml`.
- `SignInScreen` (step 06) links to `/privacy` with a plain `<a>`. That route doesn't exist yet.
- `docs/setup/google-cloud.md` (step 06) has an empty "Going to production" heading.
- Owner facts:
  - The hostname is `treasury.bangmarcel.art`.
  - The Docker network `internet` already exists, and the `cloudflared` container is attached to it.
  - The tunnel is managed from the dashboard.
  - The image is built on the VPS with `docker compose up -d --build`.

Files:

| Path | Change |
|---|---|
| `Dockerfile` | **new**: two stages |
| `.dockerignore` | **new** |
| `compose.yaml` | **new** |
| `.env.example` | **modify**: document that the same variable feeds the Docker build |
| `src/routes/privacy.tsx` | **new**: public route outside `_app` |
| `src/features/privacy/PrivacyPage.tsx` | **new**: English and Indonesian text |
| `src/features/auth/SignInScreen.tsx`, `src/features/settings/SettingsScreen.tsx` | **modify**: typed `<Link to="/privacy">` |
| `docs/setup/deploy.md` | **new** guide |
| `docs/setup/google-cloud.md` | **modify**: "Going to production" |
| `README.md` | **modify**: replace the TanStack starter text with a short project README linking to `docs/setup/*` and `docs/plans/00-README.md` |

## Design

1. **Image.** Node builds the app, and a slim runtime image runs only `.output`.

```dockerfile
# Dockerfile (new)
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_GOOGLE_CLIENT_ID
ENV VITE_GOOGLE_CLIENT_ID=${VITE_GOOGLE_CLIENT_ID}
RUN test -n "$VITE_GOOGLE_CLIENT_ID" || (echo "VITE_GOOGLE_CLIENT_ID build arg is required" && exit 1)
RUN npm run build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.output ./.output
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:3000/manifest.webmanifest >/dev/null || exit 1
CMD ["node", ".output/server/index.mjs"]
```

```gitignore
# .dockerignore (new)
node_modules
.output
.tanstack
.nitro
.git
.env
.env.*
!.env.example
docs
```

2. **Compose.** `EXPOSE` is documentation only, and there is **no `ports:`** section: the tunnel reaches the container by its name on the shared network.

```yaml
# compose.yaml (new)
services:
  treasury:
    build:
      context: .
      args:
        VITE_GOOGLE_CLIENT_ID: ${VITE_GOOGLE_CLIENT_ID:?set VITE_GOOGLE_CLIENT_ID in .env}
    image: treasury:latest
    container_name: treasury
    restart: unless-stopped
    networks: [internet]

networks:
  internet:
    external: true
```

   On the VPS, `.env` next to `compose.yaml` holds `VITE_GOOGLE_CLIENT_ID=…`. It is public, but it stays out of git anyway.

3. **Cloudflare tunnel** (written up in `docs/setup/deploy.md`):
   1. In the Cloudflare dashboard, go to Zero Trust → Networks → Tunnels, select the existing tunnel, and open Public hostnames → Add.
   2. Set subdomain `treasury`, domain `bangmarcel.art`, path empty, and service **HTTP** `treasury:3000`.
   3. Leave TLS on Cloudflare's edge (HTTPS is automatic), and leave Cloudflare's caching at the defaults. The app sets `cache-control: no-cache` on `/sw.js`, and Cloudflare honours it.
   4. Warn not to enable Rocket Loader or HTML minification for this hostname: they rewrite scripts and break the service worker and hydration.
   5. A locally managed tunnel (`config.yml`) would need this ingress rule instead:

```yaml
ingress:
  - hostname: treasury.bangmarcel.art
    service: http://treasury:3000
```

4. **`deploy.md`** covers, in order:
   - prerequisites (Docker with Compose v2, the `internet` network, a `cloudflared` container on it)
   - first deploy: `git clone`, then `cp .env.example .env`, fill in the client ID, then `docker compose up -d --build`
   - checking it from the VPS: `docker compose ps` shows the container as healthy, and `docker run --rm --network internet curlimages/curl -sI http://treasury:3000/` returns `200`
   - the Cloudflare hostname
   - checks from a laptop: `curl -sI https://treasury.bangmarcel.art/ | grep -i cross-origin-opener-policy`, and `curl -sI https://treasury.bangmarcel.art/sw.js | grep -i cache-control` shows `no-cache`
   - updating: `git pull && docker compose up -d --build`. Open phones get the "Update available" toast.
   - rolling back: `git checkout <previous tag> && docker compose up -d --build`
   - logs: `docker compose logs -f treasury`

   No user data lives on the VPS, so there is nothing to back up there.

5. **Privacy page.** `src/routes/privacy.tsx` is `createFileRoute('/privacy')({ component: PrivacyPage })`, outside `_app` so no sign-in is needed. It has a language switch at the top for visitors who haven't chosen a language. The text, in plain words in both languages, says:
   - Treasury stores the ledger only on the person's device and in their own Google Drive (`.treasury` folder).
   - The app uses only the `drive.file` permission, so it can't see other Drive files.
   - The host server receives no ledger data and no Google credentials.
   - There are no analytics or cookies beyond Google's own sign-in.
   - How to delete everything: sign out with "remove data from this device", trash the `.treasury` folder, and remove the app at myaccount.google.com → Security → Third-party connections.
   - A contact email address (the owner's support address, set in the page's constant, not hard-coded across files).

6. **Google production section** in `docs/setup/google-cloud.md`:
   1. Make sure the Branding fields from step 06 point to `https://treasury.bangmarcel.art` and `/privacy`, which now resolves.
   2. In Audience, click **Publish app**. Because the only scope is `drive.file`, which is non-sensitive, no verification review is required. Users are no longer limited to 100, and approvals no longer expire after 7 days.
   3. **Optional brand verification** puts the "Treasury" name and logo on the consent screen. It requires verifying ownership of `bangmarcel.art` in Google Search Console (a DNS TXT record in Cloudflare) and submitting from the Verification Center. Until then Google may show the domain instead of the name.
   4. Confirm that the Clients page has the origin `https://treasury.bangmarcel.art`.

## Tests

| File | Setup → action → expected |
|---|---|
| `src/features/privacy/PrivacyPage.test.tsx` (**new**; `renderWithRouter` at `/privacy`, **no session**) | (a) Renders without a session and without redirecting, and the heading is visible. (b) It mentions `.treasury` and `drive.file`. (c) Switching to Bahasa Indonesia shows the Indonesian heading. |
| `src/features/auth/SignInScreen.test.tsx` (**modify**) | The privacy link points to `/privacy`. |

```bash
npm test
```

**Deployment checks** (on the VPS):

```bash
docker compose up -d --build
```

```bash
docker compose ps
```

```bash
docker run --rm --network internet curlimages/curl -sI http://treasury:3000/
```

From any machine, after adding the Cloudflare public hostname:

```bash
curl -sI https://treasury.bangmarcel.art/ | grep -i cross-origin-opener-policy
```

```bash
curl -sI https://treasury.bangmarcel.art/sw.js | grep -i cache-control
```

**Manual end-to-end checks** on a real phone (Android Chrome and iPhone Safari):
1. Open `https://treasury.bangmarcel.art`, sign in with Google (production, no test-user list), create two IDR wallets and one USD wallet, record an expense, an income and a transfer, then tap Sync now. `My Drive › .treasury › treasury-data.json` appears.
2. Install to the home screen. Turn on airplane mode, open the installed app, add an entry, and see "Offline · 1 waiting". Turn airplane mode off and open the app: it syncs.
3. Open the site on a laptop with the same account. The same data appears.
4. Export JSON and CSV from the phone; both files open.
5. The `/privacy` page loads without signing in, in both languages.

## Done when

1. `docker compose up -d --build` on the VPS builds with the client ID as a build argument (the build fails without it) and runs a healthy `treasury` container on the external `internet` network with no published ports.
2. The Cloudflare dashboard public hostname `treasury.bangmarcel.art` → `http://treasury:3000` serves the app over HTTPS, with the COOP and `/sw.js` `no-cache` headers present.
3. `/privacy` is public, bilingual, and states that data lives only on the device and in the person's Drive.
4. The Google project is in production with only `drive.file`. The guides explain publishing and the optional brand verification.
5. `docs/setup/deploy.md` lets the owner deploy, update, roll back and read logs. The README links to all the guides.
6. The end-to-end phone checks pass: sign-in, recording, transfer, sync, install, offline and backup.
