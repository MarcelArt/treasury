# Treasury design brief

This brief is the shared input for every design direction. It says **what** the screens must say and do. How they look is each direction's job ([directions.md](directions.md)).

## The product

Treasury is a personal cash-flow ledger. One person signs in with Google and records money coming in and going out of several **wallets**. The ledger lives on the device first and is synced to a file in the person's own Google Drive. Words follow the glossary in [CONTEXT.md](../../CONTEXT.md): wallet, entry, income, expense, transfer, amount, balance, tag, occurred at.

## Who uses it, and how

- One person, on a phone, usually **one-handed and in a hurry**: at the market stall, on the back of an ojek, right after paying. The thumb reaches the bottom half of the screen; the top half is for reading.
- Later, at a desk or on the sofa, the same person reviews history and the month on a **tablet**.
- The fastest path is **+ → amount → description → save**. Everything else on the Add entry screen (wallet, tags, time) has a sensible default and stays out of the way.
- The name is **Treasury**. No tagline is required in the app itself.

## What every screen must handle

| Concern | Requirement |
|---|---|
| Layout | Mobile first. Phone below 768px: bottom navigation with five destinations (Home, Wallets, History, Summary, Settings) and a floating **+** button. Tablet from 768px: side navigation and a list/detail split. |
| Themes | Light and dark, chosen by a System / Light / Dark setting. Both themes are designed, not inverted. |
| Languages | English and Bahasa Indonesia. Indonesian labels run about 30% longer ("Pengeluaran" vs "Expense", "Tampilkan 24 entri" vs "Show 24 entries"); layouts must hold both. |
| Amounts | Mixed currencies, never converted. Formats follow the UI language: `Rp 1.250.000` and `US$12,50` in Indonesian, `IDR 1,250,000` and `$12.50` in English. Zero decimals are hidden. Amounts use tabular numerals so columns line up. |
| Totals | Home shows **one total per currency** (no conversion), then each wallet's balance. |
| Negative balance | A wallet's balance can go below zero. It is shown as a warning state (expense colour plus a non-colour cue such as a minus sign and a label), not as an error. |
| Entry rows | Description, wallet, tags, time, amount. Income gets "+" in the income colour, expense "−" in the expense colour. Transfers carry a ⇄ marker. |
| Sync | A compact sync indicator: synced, syncing, N waiting, offline, reconnect needed, error. Header on phone, side-nav footer on tablet. |
| Readability | Body text ≥ 14px (16px for primary phone text), labels ≥ 12px, text contrast ≥ 4.5:1, touch targets ≥ 44×44px. |
| Offline | The app must work offline, so the final fonts are self-hosted files (no font CDN in the app). Prototypes may load fonts from a CDN. |
| Honesty | No emoji icons, no purple gradients, no decorative stock imagery, no invented statistics. |

## Views each direction shows

Each direction's `index.html` shows these four views, each in **light and dark**:

1. **Home** on a phone (390×844): per-currency totals, wallet cards (one negative), recent entries, sync indicator, bottom nav, **+**.
2. **Add entry** on a phone, with the Expense / Income / Transfer switch, amount input with a keypad or numeric field, description, wallet, tags and the "Now · Change time" default.
3. **History** on a phone with the **filter sheet open**: wallet, type, tags, date range, text; active filter chips behind it.
4. **Home on a tablet** (1024×768): side navigation, list/detail split.

## Sample data (shared by every direction)

Honest Indonesian-context content, with some English, as one person would really type it. Today is Saturday 12 December 2026. The data lives in [`shared/treasury-sample.js`](shared/treasury-sample.js) so every direction shows exactly the same content.

| Wallet | Currency | Balance |
|---|---|---|
| Pribadi | IDR | Rp 4.812.500 |
| Katering | IDR | Rp 12.340.000 |
| Sewa rumah | IDR | −Rp 1.250.000 (negative) |
| Dollar savings | USD | US$1.240,50 |

Totals: IDR Rp 15.902.500 · USD US$1.240,50.

Recent entries include "Belanja pasar" (Rp 186.000, tags `dapur` `pasar`), "DP nasi kotak 80 porsi" (income Rp 2.400.000), "Gas LPG 12 kg", a transfer Pribadi → Sewa rumah, "Coffee with Dimas", "Token listrik PLN", "Perbaikan atap bocor", "Spotify Family" (US$16,99) and "Gaji Desember".

## Output format

- One self-contained HTML file per direction in `docs/design/directions/{a,b,c}/index.html`, opened by double-click (no server). Shared sample data and the device frame come from `docs/design/shared/` as classic scripts.
- Phone frames at 390×844 (iPhone frame ported from the huashu-design `ios_frame.jsx` constants), tablet frame at 1024×768.
- A language switch (EN / ID) and a theme pair (light and dark side by side) on every direction page.
- Screenshots: `docs/design/directions/{a,b,c}/screenshot.png`.
