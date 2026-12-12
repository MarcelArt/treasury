# 01 · Design direction (huashu-design, gated on the owner's pick)

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** Treasury has an approved visual direction. Prototypes of every screen exist at phone and tablet sizes in light and dark themes, and `docs/design/DESIGN.md` turns that direction into tokens and component rules that steps 03–16 implement in React + Tailwind.

**Prerequisites:** none. This step can run in parallel with [02](02-tooling-and-client-only-rendering.md).

**Ends when:** the owner has picked one of three directions, the pick is recorded in their own words, and the chosen direction is expanded to all screens with tokens. No application code changes in this step.

## Starting point

- No design assets exist. `src/styles.css` contains only `@import "tailwindcss";` and a body reset. `src/routes/index.tsx` is the TanStack placeholder ("Welcome to TanStack Start").
- The design skill is `huashu-design` at `~/.claude/skills/huashu-design/SKILL.md`. Its rules that apply here:
  - Run its three start-up scripts (`learn.py`, `design_lint.py ledger`, `capabilities.py`) with `$HD` set to the skill root.
  - For a mobile app prototype, read `references/app-prototype.md`. For the tablet layout, also read `references/modules/web.md`.
  - **Three-direction gate.** Sketch six candidates on one thumbnail page, then build the three strongest and most different ones as full HTML and screenshot them. **Stop and wait for the owner's pick.** Record the pick in `direction-approved.md`.
  - Readability floor: body text ≥ 14px, labels ≥ 12px, contrast ≥ 4.5:1. No emoji icons, no purple gradients, no fake data walls. Use honest Indonesian-context sample data (Rupiah amounts, Indonesian descriptions such as "Belanja pasar", and also some English).
  - The skill does not build production web apps. Its output here is prototypes and a specification; steps 03+ build the real UI.
- Product facts to design for: the glossary [CONTEXT.md](../../CONTEXT.md), and the requirements summarized in the [index](00-README.md#agreed-requirements).

Files to create (all **new**):

| Path | Content |
|---|---|
| `docs/design/candidates.html` + `docs/design/candidates.png` | Six-candidate thumbnail page |
| `docs/design/directions/a/index.html`, `b/…`, `c/…` + screenshots | Three full directions |
| `docs/design/direction-approved.md` | The owner's pick, quoted, plus the reasons |
| `docs/design/prototype/` | The chosen direction expanded to every screen (HTML) + screenshots |
| `docs/design/DESIGN.md` | Tokens and component rules (format below) |
| `public/favicon.svg`, `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon-180.png` | App mark, used by steps 03 and 15 |

## Design

1. **Brief.** Write `docs/design/brief.md`. It covers:
   - The product: a personal cash-flow ledger, used one-handed on a phone and often in a hurry.
   - The name "Treasury".
   - Mobile first, with a tablet layout.
   - Both a light and a dark theme, chosen by a System / Light / Dark setting.
   - Two UI languages: English and Bahasa Indonesia. Indonesian labels are about 30% longer, so test layouts with them.
   - Amounts in mixed currencies: `Rp 1.250.000`, `US$12,50`, `IDR 1,250,000`.
   - Negative balances shown as a warning state.
   - The fastest path is **+ → amount → description → save**.
2. **Directions.** Build the six candidates using the skill's three methods: best designer, real-world reference, and random style roulette. Pick the three strongest and most different. Each direction's `index.html` shows these four views:
   - Home on a phone (390×844)
   - Add entry on a phone, with the Expense / Income / Transfer switch
   - History with the filter sheet open, on a phone
   - Home on a tablet (1024×768, side navigation, list/detail split)

   Each of these views is shown in both light and dark. **Present all three and stop.**
3. **Record the pick.** Write `direction-approved.md` with the owner's words, the chosen direction, and any changes they asked for.
4. **Expand the chosen direction** in `docs/design/prototype/`. Cover every screen and state that later steps build:

   | Screen | States |
   |---|---|
   | Sign in (`/signin`) | idle, popup closed error, offline |
   | Home | per-currency totals, wallet cards, recent entries, empty first-run state |
   | Wallets list + wallet form | currency picker search, locked-currency note, archived section |
   | Wallet detail | balance (incl. negative), entries |
   | Add / edit entry | expense, income, transfer; tag chips with autocomplete; "Change time" expanded |
   | History | filter sheet, active filter chips, transfer ⇄ marker, "Show more", tablet split |
   | Summary | month switcher, per-currency cards, tag breakdown, 6-month bar chart |
   | Tags | rename / merge confirm, delete confirm |
   | Settings | language, theme, account, sync, backup (export/import + merge/replace dialog), sign-out dialog |
   | Sync indicator | synced, syncing, N waiting, offline, reconnect needed, error |
   | Toasts | undo delete, update available |
   | Privacy page | long-form text |

5. **Write `DESIGN.md`** in this shape, because steps 03+ copy the token values from it:

```md
# Treasury design system

## Tokens
| Role | CSS variable | Light | Dark |
|---|---|---|---|
| Page background | --color-bg | oklch(...) | oklch(...) |
| Raised surface | --color-surface | ... | ... |
| Primary text | --color-fg | ... | ... |
| Muted text | --color-fg-muted | ... | ... |
| Accent / primary action | --color-accent | ... | ... |
| Income amount | --color-income | ... | ... |
| Expense amount / negative balance | --color-expense | ... | ... |
| Border | --color-border | ... | ... |
| Focus ring | --color-focus | ... | ... |

Typography: font families (self-hosted files, no CDN, because the app must work offline), sizes, weights, tabular numerals for amounts.
Spacing, radii, elevation, motion durations/easings.
Breakpoint: phone < 768px (bottom nav), tablet ≥ 768px (side nav + list/detail).

## Components
BottomNav, SideNav, Fab, WalletCard, AmountText, AmountInput, EntryRow, TagChip/TagInput, Sheet, Dialog, Toast, SyncIndicator, CurrencyPicker, MonthSwitcher, BarChart — anatomy, states, sizes (touch targets ≥ 44px).
```

6. **Export the app mark** as the SVG and PNG files listed above. The maskable icon keeps its content inside the central 80% safe zone.

## Tests

There's no code, so verification is visual and recorded:

- Run the skill's contrast and readability checks on every prototype page, including its `design_lint.py` where it applies. Record the results at the bottom of `DESIGN.md`.
- **Manual check:** open each file in `docs/design/prototype/` in a browser at 390×844 and at 1024×768, in both themes, with Indonesian labels. Nothing should overflow, text must never sit under 14px, and amounts should line up as tabular numbers.

## Done when

1. `docs/design/directions/{a,b,c}/` exist with screenshots, and the owner picked one. `direction-approved.md` quotes the pick.
2. `docs/design/prototype/` covers every screen and state in the table above, at phone and tablet sizes, in light and dark.
3. `docs/design/DESIGN.md` defines every token in the table for both themes, plus typography with self-hosted font files, spacing, radii, motion and the component list.
4. The icon files listed above exist in `public/`.
