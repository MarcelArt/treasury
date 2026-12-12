# Treasury design

Step 01 of the [plan](../plans/01-design-direction.md). **Approved direction: A · Rechner** ([direction-approved.md](direction-approved.md)).

Open any `.html` file by double-clicking; no server is needed. Fonts load from Google Fonts in these prototypes only; the app self-hosts them (see [DESIGN.md](DESIGN.md)).

## Start here

| File | What it is |
|---|---|
| [DESIGN.md](DESIGN.md) | **The design system**: tokens for both themes, typography with self-hosted fonts, spacing, radii, elevation, motion, layout, and every component's anatomy and states. Steps 03–16 copy from it. |
| [prototype/index.html](prototype/index.html) | Every screen and state at phone size (390×844) and tablet size (1024×768), in light and dark, as live clickable frames, with an English / Bahasa Indonesia switch. |
| [prototype/](prototype/) | One file per screen: `signin`, `home`, `wallets`, `wallet`, `entry`, `history`, `summary`, `tags`, `settings`, `privacy`, `system` (the sync indicator and toasts). Each responds to the viewport like the app will; add `?theme=dark`, `?lang=id` or `?state=…`. |
| [prototype/shots/](prototype/shots/) | `<screen>-phone.png`: every state in three rows (light English, dark English, light Indonesian). `<screen>-tablet.png`: light and dark, in English (top) and Indonesian (bottom). |
| [icons/](icons/) | App mark sources. The exported files are in `public/` (`favicon.svg`, `icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon-180.png`). |
| [direction-approved.md](direction-approved.md) | The owner's pick, quoted, plus what it commits to, including the in-app keypad that changes step 08's amount input. |

## How the direction was chosen

| File | What it is |
|---|---|
| [brief.md](brief.md) | Shared design brief: the product, constraints, the four comparison views, the sample data |
| [directions.md](directions.md) | The six candidate cards (method, source, what was borrowed) and why three were built |
| [candidates.html](candidates.html) / `candidates.png` | Six-candidate thumbnail board |
| [directions/a/](directions/a/), [b/](directions/b/), [c/](directions/c/) | The three full directions with screenshots: **A · Rechner** (picked), B · Grotesk ledger, C · Bandung deco |
| [directions/BUILD-NOTES.md](directions/BUILD-NOTES.md) | The build rules every direction followed |
| [shared/treasury-sample.js](shared/treasury-sample.js) | Shared sample data, EN/ID strings, amount formatting, icons and device frames, used by every page here |
