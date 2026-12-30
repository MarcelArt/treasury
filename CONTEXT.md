# Treasury

A personal cash-flow ledger and gold portfolio tracker. A person signs in with their Google account, records money coming in and going out of several wallets alongside their physical gold holdings, and keeps their ledger in their own Google Drive rather than on the app's host.

## Language

### Identity and storage

**Google account**:
The person's Google identity. It owns one ledger and the Drive copy of it.
_Avoid_: Account (on its own), user account, profile

**Ledger**:
Everything one Google account has recorded: its wallets, their entries and its gold holdings.
_Avoid_: Database, data, book

**Local copy**:
The ledger as stored on one device, which the app reads and writes first.
_Avoid_: Cache, offline data

**Drive copy**:
The ledger as stored in a file inside the `.treasury` folder of the person's Google Drive.
_Avoid_: Cloud data, remote, server copy

**Sync**:
Bringing the local copy and the Drive copy into agreement entry by entry, where the most recent edit of each wallet or entry wins.
_Avoid_: Upload, save, backup

**Backup**:
A JSON or CSV file of the ledger that the person exports to keep or imports to restore.
_Avoid_: Sync, snapshot

**Excel export**:
An Excel file of one wallet's entries in a date range, oldest first, for reading in a spreadsheet. It can't be imported.
_Avoid_: Backup, report, statement

### Money

**Wallet**:
A named pot of money the person tracks on its own, such as Personal, Catering or House rental. Each wallet has one currency and starts at zero.
_Avoid_: Account, pocket, fund

**Archived wallet**:
A wallet hidden from pickers, the home screen and (unless the person includes it) the summary, whose history is kept.
_Avoid_: Deleted wallet, closed wallet

**Entry**:
One recorded movement of money into or out of one wallet: either an income or an expense.
_Avoid_: Transaction, record, row, item

**Income**:
An entry that adds its amount to its wallet's balance, recorded as a debit in the wallet's accounting view.
_Avoid_: Deposit

**Expense**:
An entry that subtracts its amount from its wallet's balance, recorded as a credit in the wallet's accounting view.
_Avoid_: Spending, withdrawal

**Debit**:
An increase to a wallet's balance (an income or incoming transfer half), following asset cashbook accounting.
_Avoid_: Expense, bank-statement debit

**Credit**:
A decrease to a wallet's balance (an expense or outgoing transfer half), following asset cashbook accounting.
_Avoid_: Income, bank-statement credit

**Transfer**:
An expense in a source wallet and an income in a destination wallet with the same amount, linked to each other. Both wallets have the same currency.
_Avoid_: Move, exchange

**Balance adjustment**:
An income or expense that brings a wallet's balance to the amount the person says it actually holds. The person types the actual balance; the difference from the balance at that moment is recorded as a debit when the wallet holds more, or a credit when it holds less.
_Avoid_: Correction, reconciliation, opening balance

**Amount**:
How much money an entry moves, always positive. Whether it adds or subtracts comes from the entry being an income or an expense.
_Avoid_: Value, total, sum

**Balance**:
A wallet's incomes minus its expenses up to a given point.
_Avoid_: Opening balance, starting balance (wallets have none)

**Brought-forward balance**:
A wallet's balance immediately before the start of a filtered date range.
_Avoid_: Opening balance, starting balance

**Tag**:
A free-text lowercase label on an entry. An entry can have any number of tags, and tags are shared across all wallets.
_Avoid_: Category, label, group

**Occurred at**:
The moment the money actually moved. It defaults to when the entry is typed in and the person can change it.
_Avoid_: Date, timestamp, created at

### Gold

**Gold holding**:
One recorded physical gold bar or lot owned by the person, with a brand, weight in grams, buy price and purchase time.
_Avoid_: Collection, gold entry, asset, item

**Gold price snapshot**:
The public Antam and UBS buy and buyback price tables per gram denomination scraped at a single point in time.
_Avoid_: Price feed, market quote, spot price

**Buy price**:
The retail IDR price to purchase a gold bar, or the total IDR the person paid when acquiring a gold holding.
_Avoid_: Purchase cost, retail rate

**Buyback price**:
The IDR price a dealer pays to buy a gold bar back, used to value a gold holding's current worth.
_Avoid_: Sell price, bid price

**Spread**:
The percentage gap between a denomination's buy price and buyback price at a given gold price snapshot.
_Avoid_: Margin, fee

**Purchased at**:
The moment the person bought a gold holding. It defaults to the current time and can be backdated, never set in the future.
_Avoid_: Purchase date, bought date, created at

**Privacy mode**:
A per-device view toggle that masks personal balances, amounts, weights, counts and profit/loss indicators while keeping structure and public gold market prices visible.
_Avoid_: Hide mode, stealth mode, incognito
