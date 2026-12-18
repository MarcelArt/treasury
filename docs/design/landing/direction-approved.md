# Approved direction — Treasury Landing Page (`/`)

**Picked:** Direction **B · Split Folio**, on 2026-12-19, with one refinement.

**The owner's words:** `"direction B, but no need to display technical stuff like the json file or google drive permission scope"`

## What was shown

| Direction | Prototype | Screenshots |
|---|---|---|
| **A · Instrument First** (compact topbar + live interactive cashbook above the fold) | [directions/a/index.html](directions/a/index.html) | `directions/a/screenshot.png`, `directions/a/screenshot-dark.png`, `directions/a/screenshot-mobile.png` |
| **B · Split Folio** (sticky dark-charcoal sign-in column + scrolling warm-paper proof folio) | [directions/b/index.html](directions/b/index.html) | `directions/b/screenshot.png`, `directions/b/screenshot-dark.png`, `directions/b/screenshot-mobile.png` |
| **C · Ruled Specification** (flush 1px hairline grid + 3-mode UI/JSON inspector) | [directions/c/index.html](directions/c/index.html) | `directions/c/screenshot.png`, `directions/c/screenshot-dark.png`, `directions/c/screenshot-mobile.png` |

Three alternates were also shown on the six-candidate thumbnail board ([candidates.html](candidates.html) / `candidates.png`): **4 · Candid Letter**, **5 · Sync Console**, and **6 · Cashbook Fact Sheet**. All six cards are in [directions.md](directions.md).

## What the pick commits to

1. **Sticky 44/56 Split Folio layout on desktop (`>= 1024px`), stacked cleanly on tablet/phone (`< 1024px`).**
   - Left sticky warm-charcoal anchor (`AppMark`, brand name, EN/ID language toggle, Light/Dark theme toggle, concise display headline, lead sentence, three plain-spoken ownership promises, mustard `Continue with Google` CTA with full error/offline/not-configured handling, and Privacy link).
   - Right scrolling warm-paper proof column using Treasury's exact v2 OKLCH `shadcn/ui` tokens (`Card`, `Table`, `Badge`, `Button`, `ToggleGroup`), `Geist` variable font with `tabular-nums`, flat `1px` borders, and zero skeuomorphism.
2. **Zero technical jargon on the landing page (owner's explicit adjustment).**
   - **Remove** the raw `treasury-data.json` code preview, `.treasury/treasury-data.json` path strings, `drive.file` permission scope badges/labels, `IndexedDB` mentions, and `0 bytes` server terminology.
   - Keep every promise and proof section written in warm, everyday language for anyone managing personal or side-business cash flow:
     1. **Totals by currency & clickable wallets** (`Pribadi`, `Katering`, `Sewa rumah` below-zero warning, `Dollar savings` USD — one total per currency, never silently converted).
     2. **Interactive sample cashbook** (click any wallet, switch `Dec 2026` vs `11–12 Dec` to see Brought-forward balance, or filter by tag to see the dashed-balance rule, showing real Debit, Credit, Transfer, and Running Balance columns).
     3. **Built for everyday cashbooks** (plain-spoken 2×2 capability cards: separate wallets & native currencies, linked transfers, offline-ready app on phone & desktop, easy export/backup anytime).
     4. **Private by design** (plain-spoken 4-row summary: stored on your device and in your own Google Drive, never on our servers, no ads or tracking, delete anytime — linking to `/privacy` for anyone who wants full details).
3. **Root (`/`) unauthenticated routing.**
   - Unauthenticated visits to `/` render `LandingPage` directly at `/` (no redirect to `/signin`).
   - Authenticated visits to `/` render the full `AppShell` + `HomeScreen` (sharing the authenticated shell wrapper with `/_app`).
   - Signing in with Google directly on `/` transitions smoothly into `HomeScreen` at `/`.
   - Signing out while on `/` transitions cleanly back to `LandingPage` at `/`.
   - `/signin` remains functional for deep links and unauthenticated redirects from protected `/_app/*` routes (`/wallets`, `/history`, `/summary`, `/settings`, `/tags`).
