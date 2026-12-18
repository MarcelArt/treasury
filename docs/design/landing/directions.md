# Six candidate directions — Treasury Landing Page (`/`)

Shared input: [brief.md](brief.md). Thumbnails: [candidates.html](candidates.html) (`candidates.png`).

All six candidates inherit Treasury's approved v2 design system (`docs/design/DESIGN.md` — warm-stone / warm-charcoal OKLCH neutrals, mustard commit accent, sage Debit, terracotta Credit, flat `1px` borders, `Geist` tabular numerals, zero skeuomorphism) while exploring **genuinely distinct landing-page skeletons** rather than re-skinned SaaS templates.

Method notes:
- **Best designers (×2)**: Dieter Rams / Linear product-first workbench (put the live working instrument above the fold) and Kashiwa Sato / Swiss folio split (permanent high-contrast charcoal sign-in column paired with a scrolling proof folio).
- **Real-world references (×2)**: Vercel / Swiss Monochrome flush `1px` architectural hairline grid (`web/19-swiss-monochrome.jpg`) with a 3-mode interactive UI+JSON inspector; and iA Writer / Stripe Press candid single-column editorial product letter.
- **Roulette (`S = 55`)**:
  - Web `55 % 20 + 1 = 16` → **Web #16: Terminal-Core Soft-Futurism** (`16-terminal-core.jpg`), adapted to Treasury's warm-charcoal palette as a dark-first local-copy ⇄ Drive-file sync console.
  - East `55 % 12 + 1 = 8` → Sugiura Mandala (not structurally suited to a sign-in landing page; stepped to compatible **East #12: Japanese Magazine Dense Grid**, `12-japan-magazine-dense.jpg`), adapted as a dense modular cashbook fact sheet.

---

## 1 · "Instrument First" — Best designer: Dieter Rams & Linear Workbench *(Picked: Direction A)*

| | |
|---|---|
| Source | Dieter Rams's "let the object explain itself" + Linear / Mercury's product-first web craft (aligned with owner preference L9 for compact Linear/Mercury density). |
| Borrowed | Compact `48px` top utility bar (`AppMark + Treasury`, quick jumps, theme, EN/ID, `Sign in`), restrained asymmetric hero header (crisp headline + `Continue with Google` CTA + single-line `drive.file` assurance), placing a **live, clickable Treasury cashbook widget directly above the fold** (~220px from top). Below: a compact 2-column architectural breakdown (`How your data moves` + `Built for real cashbooks`) and a quiet closing sign-in band. |
| Hero material | Live interactive Treasury v2 accounting-book ledger in the first viewport — click wallets (`Pribadi`, `Katering`, `Sewa rumah`, `Dollar savings`), switch `Dec 2026` vs `11–12 Dec` to see Brought-forward balance appear live, or filter by tag to see the dashed-balance rule. |
| Skeleton | Utility topbar → compact asymmetric intro + live interactive ledger showcase above the fold → 2-column ruled architecture & capability grid → closing Google sign-in strip. |
| The one bold move | Letting a signed-out visitor actually operate a real interactive cashbook right in the hero before touching Google sign-in. |
| Where the form comes from | People trust a ledger when they can inspect its Debit, Credit, and Running Balance math in five seconds rather than reading marketing slogans. |

## 2 · "Split Folio" — Best designer: Kashiwa Sato & Bound Ledger Split *(Picked: Direction B)*

| | |
|---|---|
| Source | Kashiwa Sato's decisive two-zone structural contrast (`east/11-sato-minimal-symbol.jpg`) merged with the anatomy of an open bound cashbook. |
| Borrowed | A **sticky 44/56 full-viewport desktop split**: the left `44%` pane is a grounded dark warm-charcoal column (`oklch(0.185 0.006 70)` light / `oklch(0.135 0.005 70)` dark) holding `AppMark`, headline, the three ownership guarantees, `Continue with Google`, language/theme toggles, and Privacy link — permanently reachable without scrolling. The right `56%` pane is a warm-stone scrolling proof folio with four crisp specimen chapters: multi-currency wallet balances, interactive accounting-book sample, live `.treasury/treasury-data.json` file inspector, and backup/offline comparison table. Collapses cleanly to stacked sign-in + proof chapters on mobile. |
| Hero material | High-contrast sticky charcoal sign-in folio juxtaposed against scrolling warm-paper interactive ledger & Drive-file specimens. |
| Skeleton | Fixed-left 44% dark sign-in folio + scrolling-right 56% warm-paper proof column (stacked on `< 960px`). |
| The one bold move | Keeping the entire sign-in and ownership contract docked permanently in a full-height charcoal left column beside scrollable live proof. |
| Where the form comes from | Like a cloth-bound ledger cover (left) framing its crisp ruled pages and Drive file manifest (right), uniting `/signin` clarity with full product proof. |

## 3 · "Ruled Specification" — Real-world reference: Swiss Hairline Grid & Drive Manifest *(Picked: Direction C)*

| | |
|---|---|
| Source | Real-world reference: Swiss architectural hairline web specs (`web/19-swiss-monochrome.jpg` / Vercel technical pages) + candid privacy-first software sheets, rendered in Treasury's warm-stone / charcoal / mustard / sage / terracotta tokens. |
| Borrowed | Flush **1px hairline-ruled grid** spanning the viewport container with shared borders (zero floating cards in outer margins). Top ruled split pairs a bold tight-tracked statement on the left with an anchored sign-in & ownership box on the right. Immediately below: a full-width **3-mode interactive inspector** switching between `Desktop Cashbook`, `Phone Ledger`, and `Drive JSON File` (`My Drive › .treasury › treasury-data.json`) in the exact same framed bay. Below that: an accounting-style **Privacy Balance Sheet** (`Stays with you` vs `Never touches our server`) and a 4-cell ruled capability strip. |
| Hero material | Continuous 1px ruled architectural grid featuring a 3-mode interactive inspector (`Desktop Ledger` | `Phone View` | `Drive JSON File`) that treats the raw Google Drive file as a first-class artifact. |
| Skeleton | Flush 1px hairline grid: 2-cell hero row → full-width 3-mode UI/JSON inspector → 2-column privacy balance sheet → 4-cell ruled capability strip → flush closing sign-in band. |
| The one bold move | Giving the human-readable `.treasury/treasury-data.json` file its own live interactive tab right next to Desktop and Phone UI previews. |
| Where the form comes from | Both a cashbook register and an open JSON file are built on strict ruled columns and verifiable claims. |

## 4 · "Candid Letter" — Real-world reference: iA Writer / Stripe Press *(Alternate)*

| | |
|---|---|
| Source | Candid single-column product letters (iA Writer, Stripe Press) matching Treasury's existing `PrivacyPage.tsx` `66ch` reading cadence. |
| Borrowed | Centered narrow reading column (`max-w-[700px]`) combining plain-spoken prose on why your money shouldn't live on someone else's server with inline embedded wallet chips, a compact sample ledger excerpt, and a single `Continue with Google` action at top and bottom. |
| Hero material | Unhurried editorial typography punctuated by inline real wallet totals and a compact ledger excerpt. |
| Skeleton | Minimal sticky bar + single centered `66ch` warm-paper editorial column. |
| The one bold move | Treating the landing page as a plain-spoken owner's note with zero marketing sections. |
| Where the form comes from | Treasury's privacy policy already speaks like an honest letter; this extends that exact voice to `/`. |

## 5 · "Sync Console" — Roulette Web #16 (`S = 55`): Terminal-Core Soft-Futurism *(Alternate)*

| | |
|---|---|
| Source | Roulette Web #16 (`16-terminal-core.jpg`), remapped from purple/blue to Treasury's warm charcoal (`oklch(0.185 0.006 70)`) + mustard / sage / terracotta. |
| Borrowed | Dark-first landing canvas pairing a crisp left statement + Google sign-in button with a right-side live **Local Copy ⇄ Drive Copy** sync console showing real entry writes, `drive.file` scope boundaries, and entry-by-entry conflict merge over a 4-cell bottom spec bar (`0 bytes on server`, `drive.file only`, `Offline IndexedDB`, `JSON & CSV`). |
| Hero material | Dark warm-charcoal live sync & JSON diff console. |
| Skeleton | Dark full-bleed 2-column hero (copy left, sync console right) + 4-cell technical spec bar + light/dark toggleable ledger section below. |
| The one bold move | Opening dark-first with a live sync pipeline diagram showing local IndexedDB merging into Google Drive. |
| Where the form comes from | Treasury's defining architectural promise is local-first storage syncing directly from browser to Drive with zero server in the middle. |

## 6 · "Cashbook Fact Sheet" — Roulette East #12 (adapted from `S = 55`): Japanese Magazine Dense Grid *(Alternate)*

| | |
|---|---|
| Source | Japanese lifestyle magazine dense data grid (`12-japan-magazine-dense.jpg`), rendered cleanly in Treasury's flat `1px` border system. |
| Borrowed | High-density asymmetric 12-column poster grid where multi-currency totals, sample ledger excerpt, Drive ownership path, transfer pairing, and offline PWA badges occupy proportional bordered cells accented with crisp `3px` functional top rules (Mustard, Sage, Terracotta, Charcoal). |
| Hero material | Dense proportional modular grid condensing the entire product into one scannable sheet. |
| Skeleton | Topbar + asymmetric 12-column modular fact-sheet grid with `3px` functional top rules + compact sign-in block. |
| The one bold move | Compressing the entire product pitch, live sample wallets, and privacy architecture into a single dense reference sheet. |
| Where the form comes from | Everyday cash-flow tracking is quick reference work; a fact-sheet grid respects the visitor's time. |

---

## Picked for full interactive builds

Selected for maximum structural contrast, zero template slop, and strongest fit with Treasury's brand and user preferences:

| Direction | Candidate | Temperature | Skeleton & key difference |
|---|---|---|---|
| **A** | **1 · Instrument First** | Neutral, product-first workbench | Compact top intro puts a **live clickable Treasury accounting ledger** right above the fold; clean 2-column data-flow & capability breakdown below. |
| **B** | **2 · Split Folio** | Bold architectural contrast | **Sticky 44% dark warm-charcoal sign-in column** permanently docked beside a scrolling 56% warm-paper proof folio (wallets, ledger, Drive JSON, backups). |
| **C** | **3 · Ruled Specification** | Quiet, precision architectural grid | Flush **1px continuous hairline grid** featuring a **3-mode interactive inspector (`Desktop Ledger` \| `Phone View` \| `Drive JSON`)** and an accounting-style Privacy Balance Sheet. |

Alternates **4 · Candid Letter**, **5 · Sync Console**, and **6 · Cashbook Fact Sheet** are shown on [candidates.html](candidates.html) (`candidates.png`) and any can be promoted to a full build on request.
