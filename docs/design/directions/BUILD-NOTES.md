# Build notes for the three full directions

These rules apply to directions A, B and C. Each direction lives in its own folder (`a/`, `b/`, `c/`) as a single `index.html` with screenshots next to it.

## Read first

- [`../brief.md`](../brief.md): what every screen must handle, plus the sample data.
- [`../directions.md`](../directions.md): your direction's card (source, what is borrowed, hero material, skeleton, bold move).
- [`../shared/treasury-sample.js`](../shared/treasury-sample.js): the API for the shared data, i18n, formatting, icons and device frames. **Do not edit it.** If it has a bug, work around it locally and report it.
- [`../candidates.html`](../candidates.html): your candidate's thumbnail. Its `.cN` CSS and `R.cN()` renderer are the agreed starting look for Home; expand from it rather than redesigning it.
- Glossary: [`../../../CONTEXT.md`](../../../CONTEXT.md). Use its words in the UI copy: wallet, entry, income, expense, transfer, tag, balance.

## The page

1. **Four views, each in light and dark.** Mount each with `TS.mountPair(container, { kind, scope, state, render, caption })`, or with two `TS.device(...)` calls.
   - Home, phone.
   - Add entry, phone. Initial state: kind `expense`, amount `"186000"`, description "Belanja pasar", wallet `w1`, tags `dapur` and `pasar`.
   - History, phone, with the **filter sheet open**. Initial filter is `TS.demoFilter`; the chips behind the sheet show it.
   - Home, tablet (1024×768): side navigation and a list/detail split, with "Belanja pasar" (`e1`) selected in the detail pane.
2. **Every device is a small working state machine** through the `data-go` / `data-set` / `data-toggle` / `data-pick` / `data-key` attributes, which `TS.device` handles. At least these must work:
   - bottom nav: Home ⇄ History
   - **+** opens Add entry
   - the kind switch changes Expense / Income / Transfer; Transfer shows From and To
   - the keypad or amount input types digits
   - tag chips toggle
   - the filter sheet opens and closes, and its options toggle
   - tablet rows select into the detail pane

   Destinations that are not designed yet (Wallets, Summary, Settings) can show a one-line note: `TS.m().notDesigned`.
3. **A language switch** (English / Bahasa Indonesia) re-renders everything through `TS.setLang`. The page must also start in Indonesian when opened with `?lang=id`. Layouts must hold the Indonesian strings without clipping or overflowing.
4. **Tokens.** Define these on `.t-light` and `.t-dark`, scoped to your direction class, using oklch:
   - `--color-bg`, `--color-surface`, `--color-fg`, `--color-fg-muted`, `--color-accent`, `--color-income`, `--color-expense`, `--color-border`, `--color-focus`
   - plus any direction-specific extras
   - `--status-fg` (the status bar text colour) and `--home-ind` (the home indicator colour) for each theme

   Put a token table (role, variable, light, dark) in a CSS comment at the top of the `<style>`. The dark theme is designed, not inverted.
5. **The showcase board** is the direction's first poster, not a row of equal phones. Its background and type follow the direction. Phones stay at least 300px wide (keep them at scale 1). The required board composition for your direction is in your brief.

## Product rules to show correctly

- Amounts come from `TS.fmt` / `TS.entryAmount` / `TS.typedAmount`, never typed by hand. Use tabular numerals everywhere. Income is "+" in the income colour, expense "−" in the expense colour.
- Transfer halves both appear in all-wallet lists. Each has a ⇄ marker and `TS.transferNote(e)` ("To Sewa rumah" / "From Pribadi"), and keeps its own sign.
- Negative balances (Sewa rumah) use a warning state: the expense colour, a minus sign and the "Below zero" label. They are not shown as errors.
- Home shows **one total per currency** (IDR and USD), never converted.
- The sync indicator ("Synced") is in the phone header and in the tablet side-nav footer.
- Add entry is built for one-handed use. The fast path, **amount → description → save**, sits in the lower two thirds. Wallet, tags and "Now · Change time" have defaults and stay compact. In Transfer, the Dollar savings wallet shows as unavailable next to an IDR wallet (same currency only).
- History filter sheet contents:
  - wallet: All wallets plus the four wallets
  - type: All / Expense / Income / Transfer
  - tags: multi-select chips from `TS.tags`
  - date range: This month / Last month / Last 30 days / Custom…
  - a "Clear all" control
  - a primary "Show N entries" button, where N comes from `TS.filterEntries`

  Behind the sheet: the search field, a Filters button with a count badge, the active chips (each removable), and the day-grouped list.
- Tablet: side nav with the brand, the five destinations and an Add entry button. The main pane holds the totals, the wallets and the recent entries list. The detail pane edits the selected entry (amount, kind, description, wallet, tags, occurred at, Save, Delete).

## Hard rules

- Readability: body text ≥ 14px (primary phone text 15–16px), labels ≥ 12px, text contrast ≥ 4.5:1 in **both** themes. Check the muted text on the dark surfaces. Touch targets ≥ 44px.
- No emoji, no purple gradients, and no decorative imagery or invented statistics.
- No template decoration:
  - no all-caps eyebrow label above every heading
  - no "A · B · C" middle-dot chains
  - no "→" tails on buttons
  - no 01/02/03 numbering
  - no one-word colour swaps in headings
  - no coloured glow shadows
- Self-contained: one `index.html`. It loads `../../shared/treasury-sample.js` as a classic script and fonts from Google Fonts, and fetches nothing else. Inject `TS.frameCSS` into a `<style>`.
- Zero console errors.

## Verify before reporting

- Screenshot with `/tmp/claude-1000/s/046229917233/scratchpad/shot.sh <abs html path or file URL incl. ?lang=id> <abs png> <width> <height>`. It runs headless Chromium for file URLs; pass the absolute path, and it adds `file://`.
- Save `screenshot.png` (English) and `screenshot-id.png` (`?lang=id`). Size the window to the whole board.
- **Open the PNGs and look at them.** Fix clipping, overflow, collisions, and any text under the floors.
- Run `python3 ~/.claude/skills/huashu-design/scripts/design_lint.py check <your index.html>`. Fix the red findings; remove the yellow template-decoration findings.
- Check for console errors with headless Chromium, for example `--enable-logging=stderr --v=0` and grep for `Uncaught`, or another method you trust.
