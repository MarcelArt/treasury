# Treasury

A mobile-first, offline-capable cash-flow ledger. People sign in with Google and record income, expenses and transfers across several wallets. The ledger lives on the device first and syncs to one file in the person's own Google Drive; the server that hosts the app never sees ledger data or Google credentials.

Live at **https://treasury.bangmarcel.art**.

Built with TanStack Start (browser-only rendering on a Nitro server), React, Tailwind CSS and Dexie, with a Workbox service worker for offline use.

## Develop

Set up a Google Cloud project and put its client ID in `.env.local` first: [docs/setup/google-cloud.md](docs/setup/google-cloud.md).

```bash
npm install
```

```bash
npm run dev
```

The app runs at `http://localhost:3000`.

| Command | What it does |
|---|---|
| `npm test` | Runs the Vitest suite once |
| `npm run typecheck` | Type-checks without emitting |
| `npm run build` | Builds the Nitro server into `.output/`, then the service worker |
| `node .output/server/index.mjs` | Runs the production build on port 3000 |

The service worker registers only in production builds, so test offline behaviour against `npm run build`.

## Guides

- [docs/setup/google-cloud.md](docs/setup/google-cloud.md): Google Cloud project, sign-in, how data is stored in Drive, and publishing to production
- [docs/setup/deploy.md](docs/setup/deploy.md): releasing images to Docker Hub from version tags, running them on the VPS behind the Cloudflare tunnel, updating, rolling back and logs

## Project documents

- [docs/plans/00-README.md](docs/plans/00-README.md): the implementation plan, step by step, with the agreed requirements
- [CONTEXT.md](CONTEXT.md): the glossary used in code, UI text and commits
- [docs/adr/](docs/adr/): architecture decisions
- [docs/design/DESIGN.md](docs/design/DESIGN.md): the design system
