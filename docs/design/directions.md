# Six candidate directions

Shared input: [brief.md](brief.md). Thumbnails: [candidates.html](candidates.html) and `candidates.png`. Following the huashu-design three-direction gate, there are two candidates from each of three methods. The three strongest and most different were built in full under [`directions/`](directions/).

Method notes:
- The **roulette** ran at second 03, which gives index 03 % 12 + 1 = **4** in both the App section and the East Asian section of the skill's style library: App #4 "Friendly Fintech" and East #4 "Shanghai deco calendar".
- The **real-world references** were checked on 2026-12-12:
  - Copilot Money's App Store page lists it as an Apple Design Awards Finalist (2024). Its screenshots were viewed in the browser.
  - Things 3 is a two-time Apple Design Award winner, according to the skill's style library. It was seen through the library's specimen, not the app itself.
- The appearance ledger was empty, so no recent look had to be avoided.

---

## 1 · "Rechner": best designer, Dieter Rams and Dietrich Lubs (Braun calculators)

| | |
|---|---|
| Source | Braun's pocket calculators (ET 66, 1987, Dietrich Lubs with Dieter Rams): "less, but better", function-coded colour, round convex keys. |
| Borrowed | Colour marks function and nothing else. Neutral grey bodies carry everything, and **one** warm colour marks the key that commits (Save, +). Keys are round and slightly convex. Labels are small and exact, and the readout is set apart in a recessed window. |
| Hero material | The **numeric keypad** on Add entry, and a recessed "readout" window for the per-currency totals on Home. |
| Skeleton | Readout window on top, a 2×2 tile grid of wallets, then a plain list. Add entry is a calculator: readout, switch, keypad. |
| The one bold move | A full-height round-key keypad as the amount input. |
| Where the form comes from | Typing an amount is the action people repeat most, and a calculator is money's own instrument. Dark theme is the charcoal calculator body itself. |

## 2 · "Grotesk ledger": best designer, Experimental Jetset

| | |
|---|---|
| Source | Experimental Jetset (Amsterdam): grotesque type used as the image, black and white plus one primary colour, strict horizontal rules, no ornament. |
| Borrowed | Type size as hierarchy: the per-currency totals are set as large as the screen allows, and everything else stays at one text size. Thick and thin rules replace cards. Red is used only for money going out, which is the bookkeeper's red ink. |
| Hero material | Giant tabular numerals (Schibsted Grotesk, weight 800). |
| Skeleton | Masthead totals, then ruled tables (wallet / balance, time / description / amount). No radii, no shadows. |
| The one bold move | Totals at 56–64px filling the width; the IDR total is the page's headline. |
| Where the form comes from | A ledger is literally ruled columns of numbers. Here the numbers are the headline. |

## 3 · "Copilot reading": real-world reference, Copilot Money (ADA 2024 finalist)

| | |
|---|---|
| Source | Copilot Money (iOS, App Store listing: Apple Design Awards Finalist). Screens viewed on the App Store page. |
| Borrowed | A pale cool backdrop with white rounded cards. Small tinted-square icons beside every row. A line chart as the dashboard's lead card. Dense right-aligned number columns. |
| Hero material | A 30-day balance line for the IDR total (computed from entries; no new data). |
| Skeleton | Totals and sparkline card, horizontally scrolling wallet cards, then a day-grouped entry card. |
| The one bold move | The balance line, drawn edge to edge in the lead card. |
| Where the form comes from | The ledger already holds every movement, so its line over time costs nothing extra. The typeface, Plus Jakarta Sans (Tokotype, made for Jakarta's city identity), keeps it local. |

## 4 · "Things reading": real-world reference, Things 3 (Cultured Code)

| | |
|---|---|
| Source | Things 3, a two-time Apple Design Award winner. Seen through the skill's "Native Polish" specimen. |
| Borrowed | Crisp white "paper", one blue that is used only for actions, bold 30px screen titles, rows separated by indented hairlines, and a floating round **+** at the bottom right. |
| Hero material | The list itself, with typographic rhythm. |
| Skeleton | Title, two total lines, the wallet list, and the entry list, all as one column of hairline-separated rows. |
| The one bold move | None on purpose. This is the quiet control candidate. |
| Where the form comes from | Recording money is a to-do-like habit, so it borrows a list app's calm. |

## 5 · "Rupiah notes": roulette App #4, Friendly Fintech

| | |
|---|---|
| Source | Style library App #4 (Monzo-like: a saturated brand band, a white drawer sheet, large radii, pill actions). |
| Borrowed | The deep colour band holding the total with pill actions below it, a white sheet rising over it, wallets as two-column rounded "pots", and plain friendly copy. |
| Hero material | Colour itself. It is derived from the colour families of the current Rupiah notes (50k blue for the band; 20k green, 10k purple and 5k brown for the pots), not copied from Monzo's coral. A wallet's colour comes from its position in the list, so no new data field is needed. |
| Skeleton | Band with total and actions, then a drawer with a 2×2 pot grid, then entries with tinted initial avatars. |
| The one bold move | The full-bleed blue band with a 48px total. |
| Where the form comes from | Everyone in Indonesia knows money by its colour: "the blue one" is a fifty. |

## 6 · "Bandung deco": roulette East #4, Shanghai deco calendar, localized

| | |
|---|---|
| Source | Style library East #4 (1930s deco calendar posters: two inks on cream, a sunburst, stepped frames). Localized to Bandung, which has the largest collection of 1930s art deco buildings in Indonesia. Examples are Hotel Savoy Homann (A. F. Aalbers, 1939), Villa Isola (1933) and the DENIS savings bank building (1936). Checked on Wikipedia and Lonely Planet. |
| Borrowed | Two inks: peacock green and brass. Lacquer red appears only for money going out. Stepped corners on the main panel, triple streamline rules as dividers, one faint sunburst, and a Futura-era geometric typeface (Jost). |
| Hero material | The stepped green "vault" panel holding the totals. |
| Skeleton | A streamline header, the stepped totals panel, a brass-ruled wallet list, then the entry list. |
| The one bold move | The ziggurat-cornered panel and sunburst, used once on Home only. |
| Where the form comes from | A treasury is a vault, and Bandung's 1930s savings-bank buildings are the local version of one. |

---

## Picked for full builds

Picked by the criteria: each must be good alone, differ in skeleton and temperature, avoid recent work, and overdo nothing.

| Direction | Candidate | Temperature | Skeleton |
|---|---|---|---|
| **A** | 1 · Rechner | quiet, tactile | readout + tile grid + keypad |
| **B** | 2 · Grotesk ledger | bold, typographic | masthead numbers + ruled tables |
| **C** | 6 · Bandung deco | bold, heritage | stepped panel + brass-ruled lists |

The alternates are 3 (Copilot reading), 4 (Things reading) and 5 (Rupiah notes). Any of them can be built in full instead.

- 4 (Things reading) is the safest but has the least character.
- 3 (Copilot reading) sits close to 4 in family: light, cool, carded.
- 5 (Rupiah notes) is strong, but its saturated band competes with the red negative-balance warning.

## Built directions

| | Page | Screenshots | Board composition |
|---|---|---|---|
| A · Rechner | [directions/a/index.html](directions/a/index.html) | `a/screenshot.png`, `a/screenshot-id.png` | Local close-up: Add entry at the centre beside a 2.2× keypad detail; light band, then charcoal band |
| B · Grotesk ledger | [directions/b/index.html](directions/b/index.html) | `b/screenshot.png`, `b/screenshot-id.png` | Typographic poster: giant "Treasury", a strict column grid, ruled captions, dark set on a black band |
| C · Bandung deco | [directions/c/index.html](directions/c/index.html) | `c/screenshot.png`, `c/screenshot-id.png` | Task flow: Home → + → Add entry → Save → History, joined by brass connectors; a night band below |

Every direction shows Home, Add entry, History with the filter sheet open, and Home on a tablet, in light and dark. Every device responds to clicks. Open a page with `?lang=id` to start it in Bahasa Indonesia.

### Verification (2026-12-12)

- **Contrast and type size.** The skill's `design_lint.py check` skips itself, because Python Playwright isn't installed. Instead, a DOM audit ran in local headless Chromium. It measures every text element's contrast against its composited background (4.5:1, or 3:1 for large text) and flags text under 12px. Result: **0 failures, 0 under 12px** for A, B, C and the candidates board, in English and Indonesian.
- **Console.** 0 errors on all four pages in both languages.
- **Design hook (impeccable).**
  - C: the language switch had cramped padding; fixed.
  - A: the background was flagged as a "cream palette". It is the deliberate Braun warm grey (chroma 0.006), so the flag is suppressed for that one file in `.impeccable/config.json`.
  - The advisory "repeating stripes" note on A and C covers the deliberate divider rules, so it was left as is.
- **False positive left standing.** Indonesian clock times ("07.42") trip the skill's "01/02/03 numbering" yellow light.
