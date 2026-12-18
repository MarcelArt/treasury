# Treasury — Unauthenticated Landing Page (`/`) Brief

Shared input for all landing page design directions. When a visitor has **no active session on this device** and opens `/`, Treasury displays this landing page instead of immediately redirecting to the minimal `/signin` card. Once signed in, `/` continues to render the authenticated `HomeScreen` inside `AppShell`.

Words strictly follow [CONTEXT.md](../../../CONTEXT.md): **Google account**, **ledger**, **local copy**, **Drive copy**, **sync**, **backup**, **wallet**, **archived wallet**, **entry**, **income**, **expense**, **debit**, **credit**, **transfer**, **amount**, **balance**, **brought-forward balance**, **tag**, **occurred at**.

## Design System Context (Inherited from `docs/design/DESIGN.md` & `src/styles.css`)

- **Approved v2 aesthetic**: Flat, compact `shadcn/ui` construction (`1px` borders, `6–8px` radii, zero 3D skeuomorphic buttons, zero convex gradients, zero glow shadows, zero emoji).
- **Palette (OKLCH, WCAG >= 6.4:1 audited)**:
  - Light: `--background: oklch(0.955 0.005 85)`, `--card: oklch(0.988 0.003 85)`, `--sidebar: oklch(0.940 0.006 85)`, `--foreground: oklch(0.19 0.008 70)`, `--muted-foreground: oklch(0.41 0.010 70)`, `--border: oklch(0.855 0.008 85)`.
  - Dark: `--background: oklch(0.185 0.006 70)`, `--card: oklch(0.220 0.007 70)`, `--sidebar: oklch(0.165 0.006 70)`, `--foreground: oklch(0.94 0.008 85)`, `--muted-foreground: oklch(0.74 0.012 80)`, `--border: oklch(0.315 0.007 70)`.
  - Functional accents: Mustard `--primary` (`oklch(0.80 0.14 86)` / `oklch(0.79 0.14 86)`, ink `oklch(0.19 0.02 70)`), Sage `--income` (`oklch(0.41 0.095 150)` / `oklch(0.79 0.09 152)`), Terracotta `--expense` (`oklch(0.44 0.14 32)` / `oklch(0.77 0.11 36)`), `--transfer-muted`, `--expense-muted`.
- **Brand mark**: `AppMark` SVG (`#252220` body, `#110e0b` window with `#ede0c4` readout bar, `#4f4d4a` secondary dot, `#e6b642` mustard commit key).
- **Typography**: Self-hosted variable `Geist` (`public/fonts/geist-latin-wght-normal.woff2` + `geist-latin-ext-wght-normal.woff2`) with `font-variant-numeric: tabular-nums` and `font-synthesis: none`. Optional monospace (`JetBrains Mono` / `ui-monospace`) strictly for Drive file paths and JSON file preview.
- **Languages & Themes**: First-class **English (`en`)** and **Bahasa Indonesia (`id`)** switcher + **Light** / **Dark** theme switcher directly accessible on the landing page (persisted per device).

## Audience, Goal & Honest Content Rules

- **Audience**: Individuals tracking personal and side-business money across multiple wallets and currencies (e.g. `Pribadi`, `Katering`, `Sewa rumah`, `Dollar savings`), who want accounting-book clarity without handing financial records to a third-party database.
- **Primary conversion action**: **Continue with Google** (with official multicolor `GoogleMark`), triggering the browser-only Google OAuth (`drive.file` scope) flow directly from `/`. Must also support clean inline error/offline states (same auth errors as `SignInScreen.tsx`) and a direct link to `/privacy`.
- **Core facts to communicate (zero invented stats, zero fake testimonials, zero fake pricing/logo walls)**:
  1. **Separate wallets, native currencies**: Track each pot of money on its own (`Pribadi`, `Katering`, `Sewa rumah`, `Dollar savings`). One currency per wallet, starting from zero, totaled per currency without silent conversion.
  2. **Accounting-book cashbook**: Every wallet tracks Debit (income / incoming transfer), Credit (expense / outgoing transfer), and true running Balance. Date-range filters show a **Brought-forward balance** row; tag/type/search filters dash Balance so numbers never mislead.
  3. **Linked transfers & shared tags**: Move money between same-currency wallets as a linked pair (`⇄ To/From`) excluded from all-wallet monthly totals. Tag entries freely across wallets.
  4. **Local-first & offline PWA**: Your local copy lives in browser storage (IndexedDB) first so entries save instantly with no signal. Installable on phone, tablet, and desktop.
  5. **Your own Google Drive, zero server storage**: Syncs entry-by-entry (newest edit wins) to a single readable file `My Drive › .treasury › treasury-data.json` using only Google's `drive.file` scope (Treasury cannot see any other file in your Drive). The server only delivers static app files — never receives your ledger, Google tokens, or password. No analytics, no trackers, no ads.
  6. **Portable backups**: Export complete JSON (full restore) or CSV (spreadsheets) anytime; import with Merge or Replace.

## Deliverables & Verification Requirements

- **Output format**: Self-contained responsive web landing page verified at **Desktop (`1440×900`)** and **Mobile (`375×812`)**, in both **Light & Dark** themes and **English & Bahasa Indonesia** (`?lang=id`, `?theme=dark`).
- **Interactive preview**: Every direction embeds a working, clickable preview powered by the real Treasury v2 sample ledger (`Pribadi` `Rp 4.812.500`, `Katering` `Rp 12.340.000`, `Sewa rumah` `−Rp 1.250.000`, `Dollar savings` `$1,240.50`) — no static dummy boxes.
- **Readability floors**: Body `>= 14px` (`15–16px` on prose/mobile), labels `>= 12px`, contrast `>= 4.5:1` in both themes, touch targets `>= 44×44px` on mobile, zero console errors.
