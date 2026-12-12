# Treasury design system

Direction **A · Rechner**, approved on 2026-12-12 ([direction-approved.md](direction-approved.md)). Steps 03–16 copy token values and component rules from this file.

**The idea:** Treasury is designed like a Braun pocket calculator, the way Rams and Lubs designed them.
- **Colour marks function only.** Warm-grey bodies carry everything. **One** mustard colour marks the actions that commit (Save, **+**, Add entry, Create wallet, Reconnect Drive), and nothing else.
- **Income and expense are quiet inks**, not signals.
- **Round, slightly convex keys** with real depth.
- **A recessed "readout" window** holds the numbers that matter: totals, the typed amount, balances, monthly cards.

**Reference implementation:**
- [prototype/rechner.css](prototype/rechner.css) and [prototype/rechner.js](prototype/rechner.js) mirror every value below.
- [prototype/index.html](prototype/index.html) shows every screen and state.
- Screenshots are in [prototype/shots/](prototype/shots/).

## Tokens

The theme is set on `<html data-theme="light|dark">`. The app resolves the **System** setting with `matchMedia('(prefers-color-scheme: dark)')` and listens for changes.

| Role | CSS variable | Light | Dark |
|---|---|---|---|
| Page background (the body) | --color-bg | oklch(0.925 0.006 85) | oklch(0.255 0.006 70) |
| Raised surface (plates, wallet tiles, list groups) | --color-surface | oklch(0.965 0.004 85) | oklch(0.30 0.007 70) |
| Primary text (ink) | --color-fg | oklch(0.22 0.008 70) | oklch(0.935 0.008 85) |
| Muted text | --color-fg-muted | oklch(0.44 0.01 70) | oklch(0.76 0.012 80) |
| Accent / primary action (the commit key) | --color-accent | oklch(0.80 0.14 86) | oklch(0.79 0.14 86) |
| Text on the accent | --color-accent-fg | oklch(0.22 0.02 70) | oklch(0.20 0.02 70) |
| Income amount | --color-income | oklch(0.45 0.09 150) | oklch(0.79 0.08 152) |
| Expense amount / negative balance | --color-expense | oklch(0.48 0.14 32) | oklch(0.76 0.10 36) |
| Border (hairlines) | --color-border | oklch(0.85 0.008 85) | oklch(0.36 0.006 70) |
| Focus ring | --color-focus | oklch(0.30 0.012 70) | oklch(0.92 0.03 85) |

Material tokens: depth comes from these, not from colour.

| Role | CSS variable | Light | Dark |
|---|---|---|---|
| Readout window | --readout | oklch(0.86 0.014 95) | oklch(0.165 0.008 70) |
| Readout digits | --readout-fg | oklch(0.21 0.01 90) | oklch(0.91 0.04 86) |
| Readout labels | --readout-muted | oklch(0.42 0.012 85) | oklch(0.74 0.02 80) |
| Income / expense inside a readout | --readout-inc / --readout-exp | oklch(0.40 0.09 150) / oklch(0.43 0.14 32) | oklch(0.79 0.08 152) / oklch(0.76 0.10 36) |
| Digit key face (highlight, face, low) | --key-hi / --key / --key-lo | oklch(0.99 0.002 85) / oklch(0.955 0.004 85) / oklch(0.915 0.006 85) | oklch(0.43 0.006 70) / oklch(0.37 0.006 70) / oklch(0.33 0.006 70) |
| Key edge (the 2px "thickness") | --key-edge | oklch(0.79 0.009 80) | oklch(0.18 0.005 70) |
| Function key face (backspace) | --keyfn | oklch(0.845 0.007 80) | oklch(0.30 0.006 70) |
| Accent highlight / low / edge | --accent-hi / --accent-lo / --accent-edge | oklch(0.88 0.11 92) / oklch(0.75 0.14 80) / oklch(0.60 0.12 72) | oklch(0.86 0.11 92) / oklch(0.72 0.14 80) / oklch(0.50 0.10 70) |
| Recessed slot (inputs, search, switch track) | --slot | oklch(0.885 0.007 85) | oklch(0.205 0.006 70) |
| Raised panel (sheets, dialogs, tablet detail) | --panel | oklch(0.95 0.005 85) | oklch(0.315 0.007 70) |
| Key shine / shade / drop | --key-shine / --key-shade / --drop | oklch(1 0 0 / .9) / oklch(0.3 0.02 70 / .08) / oklch(0.3 0.02 70 / .2) | oklch(1 0 0 / .13) / oklch(0 0 0 / .25) / oklch(0 0 0 / .5) |
| Scrim behind sheets and dialogs | --scrim | oklch(0.25 0.01 70 / .34) | oklch(0.08 0.005 70 / .58) |
| Toast (inverted ink) | --toast-bg / --toast-fg / --toast-action | oklch(0.22 0.008 70) / oklch(0.95 0.006 85) / oklch(0.86 0.12 88) | oklch(0.935 0.008 85) / oklch(0.22 0.008 70) / oklch(0.40 0.09 75) |

**Dark is the charcoal calculator body, not an inversion.**
- Keys stay one step lighter than the body, and the readout one step deeper, so depth reads the same way in both themes.
- Income and expense inks are lifted in lightness, not saturation.

**Rules for using colour:**
- `--color-accent` appears only on commit actions: Save, the **+** FAB, Add entry, Create wallet, Reconnect Drive. Never on links, navigation or selection.
  - Selection is shown in ink: a selected option key turns `--color-fg` on `--color-bg`.
  - The active slide-switch thumb is a raised key.
- `--color-income` and `--color-expense` are used only for amounts, the negative-balance warning and destructive actions.
- **Destructive confirmations:** the confirm button is ink-filled with `--color-expense` (Delete, Replace everything, Sign out anyway, Remove tag).
- **Signs and negative balances:**
  - Income amounts always carry "+" and expense amounts "−" (U+2212), so colour is never the only cue.
  - A negative balance is shown in `--color-expense` with "−", plus a triangle icon and the label "Below zero" / "Di bawah nol". It is a warning, not an error.

### Typography

**Typeface: Hanken Grotesk**, weights 400–700, OFL-1.1.
- **Self-hosted** (no CDN, because the app must work offline), as plan step 03 requires: `woff2` files in `public/fonts/`, declared with `@font-face`, so step 15 can precache them.
  - **Source:** the variable files from `@fontsource-variable/hanken-grotesk` (5.3.1 on npm, 2026-12-12, OFL-1.1), copied once into `public/fonts/`. Take the `latin` and `latin-ext` subsets of the `wght` axis, normal style; Fontsource names them like `hanken-grotesk-latin-wght-normal.woff2`. Commit the OFL licence text next to them.
  - **Declaration:** `@font-face { font-family: "Hanken Grotesk"; src: url(/fonts/…-latin-wght-normal.woff2) format("woff2"); font-weight: 100 900; font-style: normal; font-display: swap; unicode-range: <the package's latin range>; }`, plus the same for `latin-ext`. Copy the `unicode-range` values from the package's CSS.
- **Family stack:** `"Hanken Grotesk", system-ui, -apple-system, "Segoe UI", sans-serif`.
- **Global:** `font-variant-numeric: tabular-nums` on `body`, so every amount, time and count lines up in columns. Hanken Grotesk's `tnum` keeps commas and periods narrow.
- `font-synthesis: none`, `-webkit-font-smoothing: antialiased`.

| Use | Size / weight / line height |
|---|---|
| Readout total (Home, IDR) | 36px / 500 / 1.2, letter-spacing −0.015em |
| Readout secondary currency | 22px / 500 |
| Typed amount (Add entry) | 40px / 500, stepped down to 34 / 29 / 25px as the string grows (13 / 16 / 19 characters) |
| Wallet balance (detail readout) | 38px / 500 |
| Monthly net (summary card) | 24px / 600 |
| Screen title (phone) | 24px / 700, letter-spacing −0.01em; 26px on tablet |
| Sheet / dialog title | 19px / 700 |
| Primary row text (entry description, wallet name, inputs) | 15–16px / 600 |
| Body text | 15px / 400–500, line height 1.4; long-form (Privacy) 16px / 1.65, measure 66ch |
| Secondary text, section labels | 14px / 500–600, `--color-fg-muted` |
| Meta (time, wallet, tag chips in rows) | 13px / 400; tag chips in rows 12px |
| Smallest label (nav labels, "Below zero", badges) | 12px / 500–700, the floor |

Nothing is set below 12px. Body text is at least 14px, and primary phone text 15–16px.

### Spacing, radii, elevation, motion

**Spacing:** 4px grid, with steps 4, 6, 8, 10, 12, 14, 16, 20, 24 and 32.
- Phone gutter: 16px for plates, 20px for rows and labels.
- Tablet gutter: 24px.
- Rows are at least 58px tall (entries) or 56px (list items). Form rows are at least 44px.

**Radii:**

| Element | Radius |
|---|---|
| Round keys, FAB, avatars | 50% |
| Save key (tall pill) | 40px |
| Buttons | 24–26px (pill) |
| Sheet top | 28px (phone); centred card 24px on tablet |
| Dialog | 24px |
| Readout, list groups, summary cards | 16px |
| Wallet tiles, inputs | 14px |
| Slide switch | 14px track, 10px thumb |
| Option keys / chips | 10–12px |
| Row tag chips | 6px |

**Elevation:** every raised thing is a *key* or a *plate*; recessed things are *slots* and the *readout*. The exact shadow stacks are in `rechner.css`:

| Level | Used for | Shadow |
|---|---|---|
| Recessed | readout, inputs, search, switch track, selected tablet row | inset top shadow + 1px light bottom lip (`--readout-shadow`, `--slot-shadow`) |
| Plate | wallet tiles, list groups, chart card | 1px inner shine + 1–2px soft drop (`--plate-shadow`) |
| Key | buttons, option keys, digit keys | inner shine + inner shade + a 1.5–2px solid `--key-edge` + a 3–9px `--drop` |
| Commit key | FAB, Save, Add entry | same build in mustard, 3px `--accent-edge` |
| Floating | sheet, dialog, toast | panel shine + 12–48px `--drop` |

No coloured glows. Shadows are neutral warm greys, or black in dark.

**Motion:**

| Token | Value | Used for |
|---|---|---|
| `--dur-press` | 90ms, `--ease-out` | Key press: `translateY(1.5–2px)` while the edge shadow collapses to 0, released on pointer up. |
| `--dur-fast` | 160ms | Slide-switch thumb, toast in |
| `--dur-sheet` | 260ms | Sheet in (24px rise + fade). Dialogs appear without travel. |
| `--ease-out` | cubic-bezier(.2,.8,.2,1) | |
| `--ease-in-out` | cubic-bezier(.4,0,.2,1) | |

The caret in the readout blinks at 1.1s, in steps. `prefers-reduced-motion: reduce` sets all durations to 0 and stops the spinner.

### Breakpoint and layout

**Phone below 768px:**
- A sticky header holds the brand or screen title and the compact `SyncIndicator`.
- The content scrolls and keeps `150px + safe-area` of bottom padding, so the last row clears the FAB.
- `BottomNav` is fixed with five destinations: Home, Wallets, History, Summary, Settings.
- The mustard **+** `Fab` sits 18px from the right edge, above the nav.
- Pad with `env(safe-area-inset-top/bottom)`, and set `viewport-fit=cover`.
- Add entry is full-screen, with no nav.

**Tablet from 768px:**
- Grid `232px | 1fr`, or `232px | 1fr | 384px` when a detail pane is shown.
- `SideNav` holds the brand, the five destinations, a full-width mustard **Add entry** key and the `SyncIndicator` in its footer.
- Home and History show the selected entry's editor in the detail pane. Wallets shows the selected wallet's detail there.
- Add entry on a tablet puts the form on the left and the keypad on the right.
- Sheets become centred 520px cards, and toasts sit bottom-right at 380px.

Use `matchMedia('(min-width: 768px)')` (`useIsTablet`, step 10) where behaviour differs, not only layout. For example, rows open the side pane instead of navigating.

**Icons:** 24px grid line icons, 1.75px stroke, round caps and joins, `currentColor`, with no emoji. The prototype's set is in [shared/treasury-sample.js](shared/treasury-sample.js) `TS.icon`:
- home, wallets, history, summary, settings
- plus, search, filter, transfer ⇄, tag, clock, check, cloud, cloudCheck
- x, chevrons, calendar, backspace, alert, arrowUp/Down, more, trash

`lucide-react` has close equivalents if you prefer a package: house, wallet, history, chart-column, sliders-horizontal, arrow-left-right, tag, clock, delete, triangle-alert, trash-2. Check its current names before adding it.

**App mark:** a pocket calculator reduced to its readout window and its one commit key.
- **Sources:** [icons/icon.svg](icons/icon.svg) (purpose `any`, rounded), [icons/icon-maskable.svg](icons/icon-maskable.svg) (full-bleed; the content is scaled to 0.86 so it stays within the central 80% safe zone) and [icons/icon-opaque.svg](icons/icon-opaque.svg) (for Apple).
- **Exported to** `public/`: `favicon.svg`, `icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` and `apple-touch-icon-180.png`.
- **Colours:** body `#252220`, readout `#110e0b`, digits `#ede0c4`, key `#4f4d4a`, commit `#e6b642`.
- **Manifest** (step 15): `background_color` and `theme_color` are `#e8e6e2`, the light `--color-bg`. The page also sets `<meta name="theme-color" content="#e8e6e2">` and `<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#252220">` (the dark `--color-bg`).

## Components

Every interactive target is at least **44×44px**. Where a visible chip is smaller (34px option keys, 22px badges), its hit area is extended with a transparent `::after` inset.

### BottomNav
- **Anatomy:** five equal columns, each a 22px icon over a 12px label.
- **Size:** 50px tall plus safe-area padding, with a 1px `--color-border` top rule on `--color-bg`.
- **States:**
  - Inactive: `--color-fg-muted`, weight 500.
  - Current: `--color-fg`, weight 700, a 22×3px ink tab above the icon, and `aria-current="page"`.
- **Labels:** must fit Indonesian ("Pengaturan", "Ringkasan") at 12px, so no truncation.

### SideNav (tablet)
- **Anatomy:** a 232px column holding the brand (30px mark plus "Treasury" at 20/700), then the five 46px links (icon plus 15px label), then the **Add entry** commit key (52px, full width), then a footer with the `SyncIndicator`.
- **Current link:** a raised plate (`--color-surface` with the plate shadow), weight 700.

### Fab
- **Anatomy:** a 64px round commit key with a 28px "+" icon.
- **Position:** fixed at `right: 18px; bottom: 72px + safe-area`, above the nav.
- **Visibility:**
  - Hidden while a sheet is open.
  - Hidden on Add entry.
  - Hidden on Home's first run: the first-run empty state offers Create your first wallet instead.
- **Accessibility:** `aria-label` "Add entry" / "Tambah entri".

### Readout (window)
- **Anatomy:** a recessed `--readout` rectangle (radius 16, `--readout-shadow`) with a 13px label row (left: what it is; right: context such as the wallet or the "never converted" hint), then the value rows.
- **Used for:**
  - Home totals: one row per currency, never converted. The first currency is 36px and the rest 22px. The currency label sits on the left.
  - The Add entry amount.
  - The wallet detail balance.
  - The summary cards.
  - Empty and info messages.
- **States:** a negative value uses `--readout-exp` with "−".
- **Empty totals:** "Totals appear once you have a wallet."

### WalletCard (tile)
- **Anatomy:** a plate (radius 14, at least 78px tall) holding the name (14/600, ellipsis) above the balance (17/600 tabular).
- **Layout:** a two-column grid on Home with a 10px gap.
- **Negative:** the balance is in `--color-expense`, plus a 12px "⚠ Below zero" line.
- **Behaviour:** the whole tile is a link to the wallet's detail.
- **Archived wallets** never appear on Home.

### AmountText
- **Format:** `Intl.NumberFormat(locale, { style: 'currency', currency })` from hundredths. Zero decimals are hidden (`Rp 1.250.000`, `IDR 1,250,000`, `US$12,50`, `$12.50`).
- **Tones:**
  - `income`: "+" in `--color-income`.
  - `expense`: "−" in `--color-expense`.
  - `balance`: "−" and `--color-expense` only when below zero.
  - `plain`
- **Always** `white-space: nowrap` and tabular.
- **Large readouts** split the currency symbol (left label) from the number (`formatToParts`).

### AmountInput and Keypad

In code, plan step 08 builds this as `AmountReadout` (the window), `Keypad` and `AmountField` (the text-field variant), around plain keypad text that step 04's `parseAmount` reads.

This replaces the step 08 text field; see the consequence note in [direction-approved.md](direction-approved.md).

**AmountInput** is the readout window:
- **Contents:** the label row ("Amount", plus the wallet name, or "From → To" for a transfer), then a sign glyph (− / + / ⇄), then the formatted typed amount (`TS.typedAmount`), then a blinking 2px caret.
- **Element:** an `<output>` or a read-only input with `inputmode="none"`, so the OS keyboard stays closed. Physical keyboards still type: digits, Backspace, and `,` or `.` for the decimal.
- **Empty state:** "Rp 0" / "IDR 0" in `--readout-muted`.
- **Error:** a 1.5px `--readout-exp` inset ring, and the label becomes "Enter an amount greater than 0".

**Keypad** is a 4×4 grid, 16px side insets, 68px round keys, gaps 10/12px:
- **Rows:** `1 2 3 ⌫` / `4 5 6` / `7 8 9` / `000 0 ,`.
- **The decimal key** shows the language's separator: "," in Indonesian, "." in English.
- **⌫** is a function key (darker `--keyfn`).
- **Save** spans rows 2–4 of the fourth column as a tall mustard pill (check icon plus "Save" at 17/700). It is the only coloured key.
- **Input limits:** at most two decimals and 13 characters. A leading 0 is ignored.

**Tablet:** the keypad sits to the right of the form, with 72px keys. The History and Home detail-pane editor uses a normal text field styled as a readout.

### Add / edit entry screen

**Field order, top to bottom** (phone):
1. top bar: × closes; the title; Delete (in edit mode)
2. AmountInput
3. KindSwitch: Expense / Income / Transfer
4. compact rows, labels 64px wide:
   - **Wallet:** tapping cycles through or opens the picker. For a transfer, this row becomes **From** and **To**.
   - **Tags:** chips plus suggestions. Tapping + opens the TagInput.
   - **When:** "Now" plus "Change time". Change time expands to the native date-and-time input (`datetime-local`, plan step 08), which stays shown in edit mode. The prototype splits it into separate date and time inputs only so it fits the row; either is fine as long as it fits at 390px.
5. the Description slot, pinned just above the keypad
6. the Keypad

The fast path (amount → description → Save) sits entirely in the lower two thirds.

**Transfer:** the To options show other-currency wallets as dashed, disabled keys, with the hint "Transfers stay within one currency (IDR)." Editing a transfer hides the kind switch.

**Validation:**
- An empty description shows "Add a description" in the slot label and a 1.5px expense ring.
- An amount of 0 shows the readout error.

### EntryRow
- **Anatomy:** at least 58px tall.
  - Left: the description (15/600, ellipsis), with the meta line below it: time, wallet, then tag chips (12px, 1px border, radius 6) or, for a transfer half, "⇄ To Sewa rumah" / "⇄ From Pribadi".
  - Right: AmountText (15/600).
- **Divider:** a 1px `--color-border` hairline.
- **Phone:** the row links to `/entries/$id`.
- **Tablet:** the row selects into the detail pane. The selected row is a recessed slot with `aria-current="true"`, and the hairlines around it are hidden.
- **Day headers** (History, wallet detail): 13/600 muted. Labels are "Today", "Yesterday", then the full date (`Intl.DateTimeFormat`).

### TagChip / TagInput
- **Option key (chip):** 34px (40px in sheets), radius 10.
  - Off: a raised key.
  - On: ink-filled (`--color-fg` on `--color-bg`), `aria-pressed="true"`.
  - Unavailable: dashed border, muted, `aria-disabled`.
- **TagInput:** the chips of tags already added, plus an inline input, `role="combobox"`.
  - **Suggestions:** a floating panel (radius 14) with up to 6 `role="option"` rows, each 44px. The match is bold (`<mark>`), with the use count on the right ("12×"). The last row is "Add “pa”".
  - **Keys:** Enter, comma or Tab adds a chip; Backspace in an empty input removes the last one.

### SlideSwitch (KindSwitch, filters, settings)

The Braun slide switch:
- **Track:** a recessed 44px slot.
- **Thumb:** a raised key with two grip marks, sliding at `--dur-fast`.
- **Options:** equal-width `role="radio"` buttons, 14/600. The current one is `--color-fg`, the rest muted.
- **Variants:**
  - 3 options: kind; theme (System / Light / Dark).
  - 4 options: the filter type, at 13px and without grips.
  - 2 options: language.

### Keys and buttons

Every button is a key. There are five kinds:

| Kind | Look | Used for |
|---|---|---|
| **Commit** | Mustard key; the only coloured one | Save, **+**, Add entry, Create wallet, Reconnect Drive (in Settings) |
| **Ink** | `--color-fg` fill with `--color-bg` text, 2px `--ink-edge` | Primary non-commit actions: Show N entries, Create your first wallet, Sign out (in the dialog), Merge |
| **Danger** | Ink build filled with `--color-expense` | Destructive confirmations: Delete, Replace everything, Sign out anyway, Remove tag |
| **Key** | A raised neutral key | Everything else: Cancel, Sync now, Retry, Edit, Archive, Show more, × |
| **Unavailable** | No fill, no shadow, 1.5px dashed `--color-border`, label in `--color-fg-muted` (6:1+) | A disabled action, such as the offline sign-in button or Delete on a wallet with entries. It has `disabled` or `aria-disabled="true"` and is always paired with a one-line reason. Never use opacity, which drops the label below 4.5:1. |

**Sizes:** buttons are 48px tall (pill, 15/600), large ones 52px (16/700), the sign-in key 56px, round close keys 44px.

**Pressed state:** the key sinks 1.5–2px and its edge shadow collapses (`--dur-press`).

**Focus:** a 2px `--color-focus` outline, offset 2px.

### Sheet
- **Phone:** bottom sheet on `--panel`.
  - Top radius 28, 40×5px grab handle, header (19/700 title, optional "Clear all" link, × key), groups with 13/600 muted labels.
  - The primary action is a full-width 52px button at the bottom.
  - It rises over a `--scrim` and is capped at `100% − 40px`, scrolling inside.
- **Tablet:** a centred 520px card, radius 24.
- **Used for:** the History filters, the wallet form, the currency picker and the import choice.

### Dialog
- **Anatomy:** a 420px max-width card on `--panel`, radius 24, padding 22/20/16. It holds a title (19/700), body text (15px muted, with the key fact in `--color-fg` weight 600), optional fields or a checkbox, then right-aligned actions: Cancel (key) and confirm (ink, or expense-ink when destructive).
- **Role:** `role="alertdialog"` for confirmations.
- **Used for:**
  - Rename tag, which shows "Saved as: `kopi`" live.
  - Merge confirmation.
  - Remove tag.
  - Delete wallet.
  - Replace everything.
  - Sign out, with a ticked-by-default checkbox row "Remove this account's data from this device".
  - "2 changes aren't in Drive yet. Sign out anyway?"

### Toast
- **Anatomy:** a pill at least 52px tall in inverted ink (`--toast-bg` / `--toast-fg`), radius 16. It holds the message plus one 44px action in `--toast-action` (Undo / Reload).
- **Position:**
  - Phone: above the nav, or above the FAB when the FAB is shown.
  - Tablet: bottom-right, 380px.
- **Behaviour:** `aria-live="polite"`. A new toast replaces the current one.
  - **Undo delete:** times out after 6s.
  - **Update available:** never times out.

### SyncIndicator

**Compact form:** 13px muted text with a leading glyph. It sits in the header on phones and in the side-nav footer on tablets.

| State | Compact | Glyph |
|---|---|---|
| synced | "Synced · 5 min ago" (`Intl.RelativeTimeFormat`) | 8px `--color-income` dot |
| syncing | "Syncing…" | spinning history icon |
| N waiting | "3 changes waiting" | hollow 8px dot |
| offline | "Offline · 3 waiting" | cloud icon |
| reconnect needed | **Reconnect Drive** as a small raised key | cloud icon |
| error | "Drive is busy, retrying" / "Drive file problem" | ⚠, in `--color-expense` weight 600 |

**Settings full form:** the compact line, then a 15px explanation of the state, then the action:
- Sync now
- Retry
- Reconnect Drive, as a full-width commit key
- nothing, while offline or syncing

Under it: "Stored in: My Drive › .treasury › treasury-data.json".

### CurrencyPicker
- **Field:** a slot button showing the 3-letter code (48px column, 14/700) and the localized name (`Intl.DisplayNames`).
- **Opens a sheet** with a search slot (matching code or name, ignoring case and accents) and two list groups:
  - "Common": IDR, USD, SGD, EUR, MYR, JPY
  - "All currencies": alphabetical
- **Rows** are 56px with a check on the current one.
- **Locked state:** the field is replaced by a dashed lockbox with the code and name, then "Currency can't change after the first entry. This wallet already has entries in this currency."

### MonthSwitcher
- **Anatomy:** a recessed 48px slot holding ‹ (40px key), the month name (16/700, `Intl` long month and year) and › (40px key).
- **Wallet picker:** a raised key beside it ("All wallets ▾", or the wallet name, with ellipsis).
- **Below:** a 13px note with an icon: "Transfers between wallets aren't counted here." For a single wallet: "Transfers in and out of this wallet are included."

### BarChart
- **Container:** a card on a plate. The header holds "Last 6 months" and a currency SlideSwitch when the scope has more than one currency. Below it is a legend (10px swatches: Income, Expense).
- **SVG:** viewBox-based, width 100%.
  - Paired bars, 15px wide with a 3px gap, radius 3. Income is in `--color-income`, expense in `--color-expense`.
  - The y scale runs from 0 to the six-month maximum.
  - Month labels are 12px muted (`Intl` short month). The selected month gets a `--slot` column behind it and a bold label.
- **Interaction:** tapping a month group sets `month`. There is no tooltip on phones.
- **Accessibility:** `role="img"` with a summarizing `aria-label`, plus a visually hidden `<table>` holding the same numbers.

### Summary cards and tag breakdown
- **Card:** one readout per currency, with the code (14/700) and the month in the label row, then a `dl` of Income, Expense and Net. Net is 24/600, signed, and coloured by sign.
- **Tag breakdown:** grouped per currency.
  - Each row is the tag (15/600) with its amount on the right, and a 6px recessed share bar below, filled with `--color-expense` relative to that currency's expense total.
  - Untagged rows read "Untagged" in muted.
  - Rows link to History with the tag filter.
  - A footnote explains that overlapping tags can add up to more than the total.

### List group, settings and sign-in
- **List group:** a plate (radius 16) of items, each at least 56px, with an indented 1px hairline between them. An item has a title (15/600), an optional 13px muted line, and a trailing value, chevron or key.
- **Settings sections**, in order:
  1. Language
  2. Theme ("apply to this device only")
  3. Google account (avatar, name, email, Sign out)
  4. Sync
  5. Backup (Export JSON, Export CSV, Import a backup…)
  6. Tags (Manage tags)
  7. App (Install, storage status)
  8. About (Privacy, version)
- **Sign in:** a language switch at the top right, then the 88px app mark, then "Treasury" (40/700), a one-line description, and a readout listing the three promises: local first, your own Drive, the server never sees your ledger.
  - The **Continue with Google** key (56px, full width) sits at the bottom in thumb reach, with errors in a readout-style alert directly above it.
  - The real button must follow Google's sign-in branding guidelines: use the official "G" mark, not the prototype's placeholder letter.
- **Empty states:** a readout window with the short message, then a 15px explanation and one action.
  - Home: "No wallets yet", then **Create your first wallet**.
  - History: "No entries match these filters", then Clear all.
  - Tags: "No tags yet".
  - Summary: "No income or expenses in June 2026".

## Verification

Checked on 2026-12-12 against `prototype/` (11 screen files, 47 screen states):

- **Contrast**, computed from the tokens above (WCAG 2.x, sRGB from oklch):

  | Pair | Light | Dark |
  |---|---|---|
  | Primary text on the body | 13.9 | 13.0 |
  | Muted text on the body | 6.2 | 7.3 |
  | Muted text on the surface | 7.0 | 6.4 |
  | Muted text on the slot | 5.5 | 8.3 |
  | Muted text on the panel | 6.7 | 6.0 |
  | Income on the body | 5.7 | 8.4 |
  | Income on the surface | 6.4 | 7.3 |
  | Expense on the body | 5.6 | 7.1 |
  | Expense on the surface | 6.3 | 6.1 |
  | Expense on the panel | 6.1 | 5.8 |
  | Accent text on the accent | 9.2 | 9.3 |
  | Readout digits | 11.6 | 14.8 |
  | Readout labels | 5.5 | 8.4 |
  | Readout income | 5.8 | 10.3 |
  | Readout expense | 5.7 | 8.7 |
  | Toast text | 15.0 | 14.3 |
  | Toast action | 11.3 | 7.7 |

  The lowest is 5.5:1, so every pair passes 4.5:1.
- **DOM audit, every rendered state.** A script loads each screen state in headless Chromium and measures every visible text element. It checks three things:
  - contrast against the element's composited background (4.5:1, or 3:1 for text of 24px, or 18.66px bold)
  - text under 12px
  - text running past the viewport without an intentional clip (a horizontal overflow)

  | Scope | Runs | Contrast failures | Under 12px | Overflow |
  |---|---|---|---|---|
  | 47 phone states at 390×844 × light/dark × English/Indonesian | 188 | 0 | 0 | 0 |
  | 11 tablet screens at 1024×768 × light/dark × English/Indonesian | 44 | 0 | 0 | 0 |
  | **Total** | **232** | **0** | **0** | **0** |

  The first pass failed 20 runs, all on disabled buttons: the offline sign-in key and Delete on a wallet with entries. They used opacity, which drops a label to about 2.5:1. They now use the **Unavailable** key (dashed, muted label, at least 6:1).
- **Console:** 0 errors across all 47 states.
- **The skill's `design_lint.py check` and `ledger add`** did not run, because they need Python Playwright, which isn't installed. The DOM audit above covers the lint's contrast and size checks.
- **The impeccable design hook**, `detect` on all 12 prototype pages: 0 findings.
  - Two findings were resolved. A tight line height on the board's intro paragraph was fixed.
  - The "cream background" finding is suppressed for `docs/design/directions/a/index.html` and `docs/design/prototype/*.html` in `.impeccable/config.json`, because that colour is the approved Rechner body grey.
- **Manual check** at 390×844 and 1024×768, both themes, with Indonesian labels: every screen and state was read from the screenshot sheets in `prototype/shots/`.
  - **No overflow,** including Indonesian ("Tampilkan 3 entri", "Transfer hanya antar dompet dengan mata uang yang sama (IDR)", "Pengaturan" in the nav).
  - **Amounts line up** as tabular numbers.
  - **Text sizes:** body and primary text are 14–16px. Labels and meta (nav labels, times, tag chips, "Below zero") are 12–13px, which keeps the brief's label floor of 12px; nothing is smaller.
  - **Fixed while checking:**
    - The Save key showed as a white key instead of mustard.
    - The tablet Summary cards overflowed.
    - The sign-in button sat mid-screen; it moved to the thumb zone.
    - The Tags screen had no title.
    - English said "1 entries".
    - Settings showed a duplicate Reconnect key.
    - Transfer didn't explain why Dollar savings is unavailable.
    - The expanded "Change time" row clipped the native time picker.
- **Not verified here:**
  - Real devices. Only headless Chromium was used, so Safari's `date` and `time` inputs, safe areas and the variable font are unchecked.
  - Screen readers.
