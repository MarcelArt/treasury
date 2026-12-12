# Approved direction

**Picked:** A · Rechner, on 2026-12-12.

**The owner's words:** "A · Rechner"

The owner chose it from the three full directions; no changes were requested.

## What was shown

| Direction | Page | Screenshots |
|---|---|---|
| A · Rechner (after Rams and Lubs's Braun calculators) | [directions/a/index.html](directions/a/index.html) | `directions/a/screenshot.png`, `directions/a/screenshot-id.png` |
| B · Grotesk ledger (after Experimental Jetset) | [directions/b/index.html](directions/b/index.html) | `directions/b/screenshot.png`, `directions/b/screenshot-id.png` |
| C · Bandung deco (1930s Bandung savings-bank deco) | [directions/c/index.html](directions/c/index.html) | `directions/c/screenshot.png`, `directions/c/screenshot-id.png` |

There were also three alternates on the thumbnail board, [candidates.html](candidates.html) / `candidates.png`: Copilot reading, Things reading and Rupiah notes. The six cards are in [directions.md](directions.md).

## What the pick commits to

These are the rules from A's card that the rest of the design keeps:

- **Colour marks function only.** Warm-grey bodies carry everything. Mustard is the single commit colour, used only on Save, **+** and Add entry. Income and expense are quiet inks, not signals.
- **Round keys with real depth.** Keys get layered neutral shadows and no coloured glow. A recessed readout window holds the totals and the typed amount.
- **Dark theme is the charcoal calculator body.** It is designed, not inverted.
- **Typeface:** Hanken Grotesk with tabular numerals.
- **Starting values:** the token values from `directions/a/index.html`, carried into [DESIGN.md](DESIGN.md).

## Consequence for later steps

The hero of Add entry is an **in-app keypad**: round keys, a 000 key, the language's decimal separator, and a tall Save key. [Step 08](../plans/08-entries.md) originally specified the amount as a text field that opens the phone's own decimal keyboard (`inputMode="decimal"`). It was updated on 2026-12-12 at the owner's request ("Yes, update step 08"):

- On phones, and on `/entries/new` on tablets, the amount is `AmountReadout` (an `<output>`) driven by `Keypad`. Keys build plain locale text that step 04's `parseAmount` reads. Hardware keyboards type into it too, and no text input is focused automatically.
- In the tablet detail pane, the editor uses `AmountField`, a text field styled as the readout. [Step 10](../plans/10-history-and-filters.md) passes `amountMode="field"`.
- [Step 09](../plans/09-transfers.md)'s transfer form and its edit test use the keypad as well.

[DESIGN.md](DESIGN.md) specifies both components.
