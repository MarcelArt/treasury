# Six candidate directions — Treasury v2 (Compact shadcn/ui)

Shared input: [brief.md](brief.md). Thumbnails: [candidates.html](candidates.html) and `candidates.png`.
Following the `huashu-design` three-direction gate under a user-constrained design system (compact `shadcn/ui`, flat `1px` borders, zero skeuomorphism, keeping Treasury's warm-stone / charcoal + mustard / sage / terracotta OKLCH palette), two candidates were generated from each of the three methods. All token pairs were pre-audited above **6.4:1** contrast in both Light and Dark themes (Lesson L4), and all candidate fonts have verified narrow-comma `tabular-nums` (Lesson L7).

Method notes:
- **Roulette** ran at second `S = 20`, giving Web `20 % 20 + 1 = 1` (**Web #1: Editorial Brutalism** — crisp 1px rule grid & high-contrast ink header/rail) and East `20 % 12 + 1 = 9` (**East #9: Ikko Tanaka Geometric** — MUJI functional colour-block grid on warm paper).
- **Real-world references**: Linear / Mercury desktop data-table workspaces (ultra-compact `h-8` single-header SaaS workspace) and Ramp's 3-pane transaction register.
- **Best designers**: Massimo Vignelli / Unimark International (edge-to-edge architectural ruled timetables) and Stripe Press / Financial Times data tables (serif masthead + inset paper folio with Tufte horizontal-only rules).

---

## 1 · "Vignelli Schedule" — Best designer: Massimo Vignelli & Unimark International

| | |
|---|---|
| Source | Massimo Vignelli's corporate financial schedules & timetable grids: continuous 1px structural hairlines where adjacent zones share borders instead of floating as separate cards inside outer margins. |
| Borrowed | Zero outer card gutter. Sidebar, wallet topbar, 4-cell accounting summary strip (`Balance`, `Total Debit`, `Total Credit`, `Brought Forward`), filter toolbar, and accounting table form one flush architectural grid (`border-collapse`, `1px` column hairlines separating `Debit`, `Credit`, and `Balance`). `Hanken Grotesk` UI paired with `JetBrains Mono` (`14px` tabular) exclusively for numeric ledger columns. |
| Hero material | The full-bleed ruled accounting grid with vertical column rules on the three money columns and a flush 4-cell divided KPI strip. |
| Skeleton | Left `208px` warm-stone sidebar + flush divided main pane (topbar / 4-cell KPI strip / filter bar / edge-to-edge ruled table). |
| The one bold move | Eliminating outer page padding around the ledger table — the entire main pane is the accounting book. |
| Where the form comes from | A cashbook register is defined by continuous ruled columns from edge to edge, not floating cards. |

## 2 · "Paper Folio" — Best designer: Editorial financial press (FT / Stripe Press)

| | |
|---|---|
| Source | Editorial financial statements: authoritative serif display headings paired with high-data-ink-ratio horizontal-only tables (Edward Tufte / FT Chart Doctor). |
| Borrowed | `Newsreader` serif wallet title & balance figure paired with `Geist` (`tabular-nums`) for compact `shadcn` controls and table cells. Light warm-stone canvas framing an inset paper sheet (`Sidebar variant="inset"`), horizontal-only hairlines, and a double-ruled closing balance footer. |
| Hero material | Serif wallet masthead over a clean horizontal-only accounting statement with a double-ruled closing line. |
| Skeleton | Light stone `Sidebar variant="inset"` + rounded-lg paper sheet with masthead, pill filter bar, and horizontal-only table. |
| The one bold move | Pairing editorial serif headings (`Newsreader`) with dense `h-8` `shadcn` table controls. |
| Where the form comes from | Personal accounting sits between daily utility software and a private financial statement. |

## 3 · "Linear Compact" — Real-world reference: Linear & Mercury desktop workspace

| | |
|---|---|
| Source | Linear's compact desktop application shell and Mercury's transaction DataTable, mapped directly onto `shadcn/ui` (`mira` compact density). |
| Borrowed | `Geist` (`400/500/600`) across all UI and tabular numbers. A single `44px` top header bar holds the wallet title, currency badge, live balance, and mustard `+ Add entry` button (`h-8 px-3 rounded-md`) — no bulky hero banner. Directly below sits a single-row filter chip bar (`Search`, `Date range` pill, `Type`, `Tags`) and a bordered `shadcn Card` wrapping the `Table` (`py-2` compact rows, `bg-muted/50` header, subtle tinted `Badge` pills) + pinned Period Summary footer. |
| Hero material | Ultra-compact `44px` inline header + filter bar that puts the first accounting row within `108px` of the top edge (14+ rows above the fold). |
| Skeleton | `212px` collapsible `shadcn Sidebar` (nav + wallets list) + `12px`-padded workspace with single-line header, filter toolbar, and bordered DataTable card. |
| The one bold move | Moving the wallet balance inline into the `44px` header bar instead of giving it a tall banner card, maximizing vertical ledger rows. |
| Where the form comes from | When reconciling or logging daily entries on desktop, vertical space belongs to the entries. |

## 4 · "Split Inspector" — Real-world reference: Ramp 3-pane transaction register

| | |
|---|---|
| Source | Ramp's modern corporate expense register: slim left nav, central transaction table, persistent right summary/inspector rail. |
| Borrowed | `Plus Jakarta Sans` (`tabular-nums`), 3-column desktop split (`196px` sidebar + `1fr` table + `264px` right period breakdown & tag mini-bars rail). |
| Hero material | Persistent right-hand period summary & tag breakdown inspector beside the ledger table. |
| Skeleton | Three-pane desktop workspace (`Sidebar | Ledger Table | Period Inspector`). |
| The one bold move | Dedicating a third right column to live period totals and tag breakdown bars. |
| Where the form comes from | Filtering by date or tag immediately updates the visual breakdown right next to the rows. |

## 5 · "Contrast Folio" — Roulette Web #1 (Editorial Functional Contrast) × `shadcn Sidebar variant="inset"`

| | |
|---|---|
| Source | Roulette `S=20 → Web #1` (high-contrast dark ink structural chrome against light paper workspace), executed with `shadcn/ui` `Sidebar variant="inset"`. |
| Borrowed | Even in Light mode, the outer shell and sidebar use deep warm charcoal (`oklch(0.205 0.008 70)`) with a crisp mustard active-wallet indicator, framing an inset `rounded-xl` bright warm-paper workspace (`8px` inset). Inside the sheet: `Plus Jakarta Sans` headings + `Geist` table numerals, a compact split header (wallet balance on left, 3 compact period-total pills on right), inline filter bar, and a clean Tufte horizontal-only accounting table with a double-ruled closing balance footer. Dark mode uses an obsidian outer frame (`L=0.145`) around a raised charcoal sheet (`L=0.21`). |
| Hero material | The high-contrast charcoal navigation rail framing the bright inset accounting sheet, with a double-ruled bookkeeper's closing footer. |
| Skeleton | Dark charcoal outer `Sidebar variant="inset"` + bright inset `rounded-xl` ledger sheet (split header + filter bar + horizontal-ruled table + double-ruled footer). |
| The one bold move |Keeping the navigation rail dark charcoal in Light mode so navigation chrome and the accounting sheet are unmistakably separated without a single drop shadow. |
| Where the form comes from | Like a cloth-bound ledger cover framing crisp ruled accounting pages inside. |

## 6 · "Muji Modular" — Roulette East #9 (Ikko Tanaka / MUJI functional colour-block grid)

| | |
|---|---|
| Source | Roulette `S=20 → East #9` (Ikko Tanaka / MUJI functional colour coding on unbleached warm paper, crisp modular grid). |
| Borrowed | Unbleached warm paper canvas, crisp `4px`-radius square `shadcn` controls, `Figtree` typeface, and a 4-block modular top strip where each block carries a `3px` functional top rule (Charcoal = Balance, Sage = Total Debit, Terracotta = Total Credit, Mustard = Active Filter / Quick Add). |
| Hero material | The 4-cell colour-coded modular ledger header strip with `3px` functional top rules. |
| Skeleton | Compact sidebar + 4-block top bento strip + square-radius bordered accounting table. |
| The one bold move | `3px` functional colour rules encoding Balance, Debit, Credit, and Commit across a strict square-cornered grid. |
| Where the form comes from | Accounting already has four semantic signals (balance, debit, credit, action); encoding them as flat top rules removes all ornament. |

---

## Picked for full interactive builds

Selected for maximum structural diversity within the compact `shadcn/ui` + Treasury palette specification:

| Direction | Candidate | Temperature | Skeleton & key difference |
|---|---|---|---|
| **A** | **3 · Linear Compact** | Neutral, ultra-dense SaaS | Light stone `Sidebar` + `44px` inline-balance topbar + bordered `shadcn Card/DataTable` (`Geist`). Maximum rows above the fold. |
| **B** | **1 · Vignelli Schedule** | Quiet, precision register | Zero-margin edge-to-edge architectural hairline grid + flush 4-cell KPI strip + `1px` vertical money-column rules (`Hanken Grotesk` + `JetBrains Mono` numerals). |
| **C** | **5 · Contrast Folio** | Bold architectural contrast | Dark charcoal `Sidebar variant="inset"` framing a bright `rounded-xl` paper sheet + split header + Tufte horizontal-only table with double-ruled closing footer (`Plus Jakarta Sans` + `Geist`). |

Alternates shown on the 6-candidate thumbnail board ([candidates.html](candidates.html)): **2 · Paper Folio** (serif masthead), **4 · Split Inspector** (3-pane right summary rail), and **6 · Muji Modular** (`3px` colour-coded modular bento strip). Any alternate can be promoted to a full build on request.
