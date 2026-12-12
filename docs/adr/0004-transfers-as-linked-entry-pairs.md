# Transfers are a linked expense + income pair

A **transfer** is stored as two ordinary entries that share a `transferId`: an expense in the source wallet and an income in the destination wallet, with the same amount, description, tags and occurred-at. There is no separate transfer record. The person asked for transfers to appear as normal rows in each wallet, and pairs keep balance maths to "incomes minus expenses" everywhere.

## Consequences

- Both entries are always created, edited, deleted and restored together in one Dexie transaction with the same `updatedAt`, so the pair stays consistent across sync.
- Transfers are only allowed between two different wallets with the same currency.
- Per-wallet totals include transfer entries; all-wallet income/expense totals and the tag breakdown exclude entries that have a `transferId`, otherwise every transfer would inflate both income and expense.
