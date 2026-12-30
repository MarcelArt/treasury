# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The public: anyone with a Google account, Indonesian-first, who keeps their own money in several separate pots. That might be personal spending, a side business such as catering, house rental, or savings in another currency. The usual moment is one-handed on a phone, in a hurry, right after paying at a market stall or on the back of an ojek. Later the same person reviews history, the month and their gold holdings at a desk or on a tablet.

## Product Purpose

Treasury is a cash-flow ledger and gold portfolio tracker. People record incomes, expenses and transfers across wallets, each in its own currency, and track the physical gold bars they own. Success means the person trusts the numbers enough to treat Treasury as their cashbook, and can record an entry in seconds without a connection.

## Positioning

- **Private by design.** The ledger lives on the device first and syncs to one file in the person's own Google Drive (`.treasury/treasury-data.json`). The server that hosts the app never receives ledger data or Google credentials. It only stores public gold price snapshots.
- **Offline-first PWA.** You can install it, it reopens offline on any route, every write goes to the device first, and sync happens later.

Other capabilities (the accounting-book ledger, gold tracking) are real features, but these two are the claims a neighbouring money app could not truthfully copy.

## Operating Context

- Phones below 768px use a bottom nav. Tablets (768–1023px) use an icon rail. Desktops (1024px and up) use a collapsible sidebar listing active wallets.
- English and Bahasa Indonesia. Indonesian labels run about 30% longer. Number and currency formats follow the UI language (`Rp 1.250.000` in Indonesian, `IDR 1,250,000` in English).
- Light and dark themes chosen by a System / Light / Dark setting, in a colour palette: Treasury's Default, one of 24 preset themes, or the person's own Custom colours. Settings are per device: they are not synced and not included in backups.
- Google sign-in runs in the browser only, so Drive access lapses about hourly. One Sync now button, always in reach (bottom bar on phones, side nav footer, Settings), reconnects when needed and then syncs. The app never opens a popup by itself.
- Privacy mode is a per-device toggle that masks personal amounts while public gold market prices stay visible.

## Capabilities and Constraints

- The vocabulary in [CONTEXT.md](CONTEXT.md) is binding in UI copy and code: wallet, entry, income, expense, transfer, balance, brought-forward balance, tag, occurred at, gold holding, buy price, buyback price, spread, privacy mode, sync, backup.
- Wallets have one currency each and start at zero. Mixed currencies are never converted, so Home shows one total per currency. Negative balances are allowed and appear as a warning, not an error.
- Entries are added inside a selected wallet. There is no global add button.
- Transfers are a linked expense and income between same-currency wallets. They are excluded from all-wallet totals and from the tag breakdown.
- Backup: JSON (complete) and CSV (entries), re-importable by Merge or Replace.
- Excel export: one wallet's date, description, debit, credit and balance for a date range (this month by default), with headers in the UI language and the wallet's currency on every amount. It can't be imported.
- Gold: Antam and UBS holdings, valued at buyback price from snapshots scraped three times a day (09:00, 12:00 and 17:00 WIB).
- Fonts are self-hosted so the app works offline. The app uses no font CDN.
- Stack: TanStack Start (browser-only rendering on Nitro), React, Tailwind v4, shadcn/ui, Dexie, Workbox. It is deployed with Docker behind a Cloudflare tunnel at https://treasury.bangmarcel.art.

## Brand Commitments

- The name is **Treasury**. The app needs no tagline.
- Voice: plain and calm, like a careful bookkeeper. Exact words, no hype, no jokes, in both languages.
- Honesty: no emoji icons, no decorative stock imagery, no invented statistics.
- The app mark lives in `public/favicon.svg` and `public/icons/`, with its sources in `docs/design/icons/`.

## Evidence on Hand

- Real promises the product keeps (from the landing copy in `src/lib/i18n/messages.en.ts`): it works offline, the ledger is saved to the person's own Drive, the server never sees ledger or sign-in data, and there are no ads, analytics or trackers.
- A public privacy policy at `/privacy`.
- Sample ledger data for demonstrations is in `src/features/landing/sample-ledger.ts` and `docs/design/shared/`. It is illustrative, not real usage.
- There are no testimonials, user counts, press or benchmarks. Do not fabricate any.

## Product Principles

1. **The person owns the ledger.** Nothing about it touches the host, and every claim about privacy must stay literally true.
2. **Recording comes first and works offline.** The path from wallet to amount to description to save stays short and never waits on the network.
3. **Numbers are exact and honest.** No silent currency conversion, no rounding that hides money, and negative balances shown as they are.
4. **Two languages, equally.** Indonesian is not a translation afterthought. Layouts hold the longer labels.

## Accessibility & Inclusion

- Body text is at least 14px, and primary phone text and phone inputs are 16px so iOS never zooms on focus. Nothing goes below 12px.
- Text contrast is at least 4.5:1 in both themes.
- Touch targets on phones are at least 44×44px.
- Income and expense never rely on colour alone. They carry a `+` or `−` sign, and negative balances also get a label and an icon.
