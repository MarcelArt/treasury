---
version: 1
slug: "src-features-home-homescreen-tsx"
primary_target: "src/features/home/HomeScreen.tsx"
related_targets: ["src/features/shell/AppShell.tsx"]
---

# Home and app shell

Mode: Operate. Audience: a phone user, one-handed, checking money between errands; the same person at a desk later. Job: see what I have, get to a wallet, see where the month went, check gold prices. Constraints: PRODUCT.md vocabulary, two languages, one total per currency (never converted), cash and gold never added together, privacy mode, 24 palettes plus Custom in light and dark. The person pinned the layout (a mobile-banking home in the myBCA arrangement) and chose charcoal + mustard over bank blue on 2026-12-30.

Section order is pinned: top bar (app name, privacy toggle, sign out; changed from settings by the person on 2026-12-30; on phones other screens show their title in place of the app name, also the person's choice), balance cards (cash, then gold to the right), Main menu (add, remove, reorder; Wallets and Gold by default), Wallets (horizontal strip), Financial notes (cashflow diagram over all active wallets), Gold prices (table). Bottom bar: Home, Summary, Sync, History, Settings.

## Direction contract

THESIS: Treasury's own app mark, unfolded into a banking home. The mark is a charcoal body with a readout and one mustard key; the shell is a charcoal band with readout cards and one mustard key, Sync. Refuses the flat all-neutral dashboard it replaces and refuses bank blue.

OWN-WORLD: Warm charcoal band for all chrome (header, side rail, bottom bar), warm stone page, near-white cards with 16px corners, Geist with tabular figures. Mustard is spent on three things: the Sync key, commit buttons, the gold card. Menu tiles, badges and active-tab marks use neutral ink. Sage and terracotta only for income and expense.

STORY: I see my cash, gold peeks in from the right, my wallets are one swipe away, the month's money is a ring I can question, and gold prices are at the end.

FIRST VIEWPORT: Phone: charcoal band with app name left, privacy toggle and sign out right; a near-white cash card about 40px short of full width, a mustard gold card peeking at the right edge; a stone sheet with 24px top corners rising over the band; Main menu tiles; the wallet strip starting. Charcoal bottom bar with the round mustard Sync key raised through its top edge. Desktop: charcoal side rail and band form an L; both cards side by side.

FORM: Mobile-banking home, pinned by the person, not rolled. Signature interaction: the cashflow ring, which redraws between Cashflow, Expense and Income, and answers a tapped slice in its centre. seed: none (roll skipped; the person pinned the layout)

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
