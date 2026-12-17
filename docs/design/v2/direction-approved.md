# Approved direction — Treasury v2 (Compact shadcn/ui)

**Picked:** Direction **A · Linear Compact**, on 2026-12-17.

**The owner's words:** `"direction a"`

The owner selected Direction A from the three full interactive v2 prototypes with no modifications requested. This supersedes the v1 skeuomorphic "A · Rechner" surface system ([../direction-approved.md](../direction-approved.md)) while retaining Treasury's warm-stone / charcoal + mustard / sage / terracotta functional OKLCH palette.

## What was shown

| Direction | Prototype | Screenshots |
|---|---|---|
| **A · Linear Compact** (Linear & Mercury DataTable density on `shadcn/ui`) | [directions/a/index.html](directions/a/index.html) | `directions/a/screenshot.png`, `directions/a/screenshot-dark.png` |
| **B · Vignelli Schedule** (flush zero-margin architectural 1px ruled grid) | [directions/b/index.html](directions/b/index.html) | `directions/b/screenshot.png`, `directions/b/screenshot-dark.png` |
| **C · Contrast Folio** (dark charcoal `Sidebar variant="inset"` + warm-paper sheet) | [directions/c/index.html](directions/c/index.html) | `directions/c/screenshot.png` |

Three alternates were also presented on the six-candidate thumbnail board ([candidates.html](candidates.html) / `candidates.png`): **2 · Paper Folio** (`Newsreader` serif masthead), **4 · Split Inspector** (3-pane right inspector rail), and **6 · Muji Modular** (`3px` colour-coded modular bento strip). All six cards are in [directions.md](directions.md).

## What the pick commits to

1. **Pure flat `shadcn/ui` surfaces (zero skeuomorphism).**
   - `1px` crisp hairline borders (`--border`), `6px` (`rounded-md`) radii on buttons, inputs, and badges, `8px` (`rounded-lg`) radii on cards and dialogs.
   - Zero 3D raised keys, zero convex gradients, zero recessed LCD readout shadows, and zero pill-button drop shadows.
2. **Warm-stone & charcoal functional palette.**
   - Light mode: warm-stone canvas (`oklch(0.955 0.005 85)`) with crisp warm-paper cards (`oklch(0.988 0.003 85)`) and subtle stone sidebar (`oklch(0.940 0.006 85)`).
   - Dark mode: deep warm-charcoal canvas (`oklch(0.185 0.006 70)`), slightly raised card (`oklch(0.220 0.007 70)`), deeper sidebar (`oklch(0.165 0.006 70)`).
   - Mustard (`--primary: oklch(0.80 0.14 86)` light / `oklch(0.79 0.14 86)` dark with `--primary-foreground: oklch(0.19 0.02 70)`) marks commit actions (`+ Add entry`, `Save`, `Create wallet`, `Reconnect Drive`).
   - Sage (`--income`) and terracotta (`--expense`) mark Debit/Income and Credit/Expense amounts and negative-balance warnings. Every text/surface pairing meets `>= 6.4:1` WCAG contrast.
3. **Typeface: self-hosted `Geist` variable font** with `font-variant-numeric: tabular-nums` globally (verified narrow punctuation in `tnum`, self-hosted in `public/fonts/` for offline PWA precaching).
4. **44px single-line header & compact density.**
   - Wallet pages retire bulky hero banners: a `44px` top bar holds the sidebar collapse toggle, wallet name, currency `Badge`, inline live balance, secondary wallet actions (`Edit`, `Archive`), and primary `+ Add entry` (`h-8`).
   - Directly below (`12px–16px` workspace padding) sits a single-row filter bar and a bordered `shadcn Card` wrapping the accounting `Table` + pinned Period Summary footer, putting 14+ ledger rows above the fold on desktop.
5. **Three responsive tiers.**
   - Phone (`< 768px`): compact `52px` 5-tab bottom nav (no floating `+` FAB), stacked compact ledger rows with running balance, bottom `Drawer` for Add/Edit Entry and Filters.
   - Tablet (`768px – 1023px`): slim `56px` icon-rail sidebar + full-width accounting `Table` + centered `Dialog` for Add/Edit Entry.
   - Desktop (`>= 1024px`): collapsible `212px` `shadcn Sidebar` (with primary destinations + `Active wallets` 1-click list + `SyncIndicator` footer) + uncapped full-width workspace.
