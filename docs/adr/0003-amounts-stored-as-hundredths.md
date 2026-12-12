# Amounts are stored as whole hundredths in every currency

Every amount is stored as a positive integer equal to the value × 100, whatever the wallet's currency: USD 1 is `100`, IDR 1.000 is `100000`, JPY 1.500 is `150000`. Display divides by 100 and hides the fraction when it is zero (`Rp 1.000.000`, `$12.50`). The person asked for one uniform rule instead of ISO 4217 minor units, so code never needs a per-currency exponent table and amounts can be compared and summed as integers.

## Consequences

- A currency whose real minor unit is not 1/100 (JPY has none, KWD has 1/1000) is still stored in hundredths; sub-hundredth amounts cannot be recorded.
- Parsing typed input converts decimal strings to integers with string arithmetic, never floating point.
