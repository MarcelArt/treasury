import { z } from 'zod'
import { goldHoldingInputSchema, isPurchasedAtInFuture } from '#/lib/gold/schema'
import type { GoldHoldingInput } from '#/lib/gold/schema'
import type { GoldBrand, GoldHolding } from '#/lib/gold/types'
import { formatWeightKey } from '#/lib/gold/valuation'
import { newId, nowIso } from '#/lib/ledger/ids'
import { entryInputSchema, transferInputSchema, walletInputSchema } from '#/lib/ledger/schema'
import type { EntryInput, TransferInput, WalletInput } from '#/lib/ledger/schema'
import { normalizeTag, normalizeTags } from '#/lib/ledger/tags'
import type { Entry, LedgerSnapshot, Wallet } from '#/lib/ledger/types'
import type { LedgerDb, StoredEntry, StoredGoldHolding, StoredWallet } from './ledger-db'

export class NotFoundError extends Error {
  constructor(readonly what: 'wallet' | 'entry' | 'transfer' | 'goldHolding') {
    super(`The ${what} does not exist or was deleted`)
    // Not 'NotFoundError': Dexie rewraps any error with an IndexedDB
    // DOMException name into its own class when it leaves a transaction.
    this.name = 'LedgerNotFoundError'
  }
}

export class WalletHasEntriesError extends Error {
  constructor(readonly walletId: string) {
    super('Only a wallet without entries can be deleted; archive it instead')
    this.name = 'WalletHasEntriesError'
  }
}

export class CurrencyLockedError extends Error {
  constructor(readonly walletId: string) {
    super("A wallet's currency cannot change once it has entries")
    this.name = 'CurrencyLockedError'
  }
}

export class TransferCurrencyMismatchError extends Error {
  constructor(
    readonly fromCurrency: string,
    readonly toCurrency: string,
  ) {
    super(`A transfer needs two wallets with the same currency, not ${fromCurrency} and ${toCurrency}`)
    this.name = 'TransferCurrencyMismatchError'
  }
}

/** A transfer or gold wallet link can only target an active wallet. */
export class WalletArchivedError extends Error {
  constructor(readonly walletId: string) {
    super('An archived wallet cannot take part in a new transfer or gold link')
    this.name = 'WalletArchivedError'
  }
}

/** A gold holding can only link to an IDR wallet. */
export class GoldWalletCurrencyError extends Error {
  constructor(readonly currency: string) {
    super(`Only IDR wallets can be linked to a gold holding, not ${currency}`)
    this.name = 'GoldWalletCurrencyError'
  }
}

/** A gold holding's purchase time cannot be in the future. */
export class FuturePurchaseDateError extends Error {
  constructor(readonly purchasedAt: string) {
    super('A gold holding purchase time cannot be in the future')
    this.name = 'FuturePurchaseDateError'
  }
}

export type WalletPatch = Partial<WalletInput> & { archived?: boolean }

export interface AddGoldHoldingInput extends GoldHoldingInput {
  /** Optional localized description for the linked wallet expense (defaults to "Gold purchase: Antam 5g"). */
  linkedDescription?: string
}

export type GoldHoldingPatch = Partial<Omit<AddGoldHoldingInput, 'walletId'>> & {
  /**
   * - `undefined`: keep current wallet link as-is
   * - `null`: unlink from the wallet expense (entry remains in the wallet)
   * - `string`: link to this active IDR wallet (creates an expense if unlinked, or moves the linked expense)
   */
  walletId?: string | null
}

/** A raw tag as typed, normalized; empty or over-long tags are a ZodError. */
const tagSchema = z.string().transform((raw, ctx) => {
  const tag = normalizeTag(raw)
  if (tag !== null) return tag
  ctx.issues.push({ code: 'custom', message: 'Tag is empty or longer than 32 characters', input: raw })
  return z.NEVER
})

function stripWallet({ dirty: _dirty, ...wallet }: StoredWallet): Wallet {
  return wallet
}

function stripEntry({ dirty: _dirty, ...entry }: StoredEntry): Entry {
  return entry
}

function stripGoldHolding({ dirty: _dirty, ...holding }: StoredGoldHolding): GoldHolding {
  return holding
}

function defaultGoldDescription(brand: GoldBrand, weightGrams: number, note: string): string {
  const brandName = brand === 'antam' ? 'Antam' : 'UBS'
  const base = `Gold purchase: ${brandName} ${formatWeightKey(weightGrams)}g`
  return note ? `${base} — ${note}`.slice(0, 200).trim() : base
}

/** Drops `undefined` values, so a patch only overrides the fields it sets. */
function definedOnly<T extends object>(patch: T): Partial<T> {
  return Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined)) as Partial<T>
}

/**
 * Every write to the local copy goes through here. Each method runs in one
 * Dexie transaction, stamps `updatedAt = clock()` once and sets `dirty: 1`
 * on every row it touches, so both halves of a transfer always share one
 * `updatedAt` (ADR-0004) and step 13 knows what to upload. Invalid input
 * throws a `ZodError`; a missing or deleted record throws `NotFoundError`.
 */
export class LedgerRepo {
  constructor(
    private readonly db: LedgerDb,
    private readonly clock: () => string = nowIso,
  ) {}

  // ── wallets ──────────────────────────────────────────────────────────────

  async createWallet(input: WalletInput): Promise<Wallet> {
    const w = walletInputSchema.parse(input)
    const now = this.clock()
    const row: StoredWallet = {
      id: newId(),
      name: w.name,
      currency: w.currency,
      archived: false,
      deleted: false,
      createdAt: now,
      updatedAt: now,
      dirty: 1,
    }
    await this.db.transaction('rw', this.db.wallets, () => this.db.wallets.add(row))
    return stripWallet(row)
  }

  /** Renames, archives or unarchives. The currency changes only while the wallet has no entries. */
  async updateWallet(id: string, patch: WalletPatch): Promise<void> {
    const archived = z.boolean().optional().parse(patch.archived)
    await this.db.transaction('rw', this.db.wallets, this.db.entries, async () => {
      const wallet = await this.liveWallet(id)
      const next = walletInputSchema.parse({
        name: patch.name ?? wallet.name,
        currency: patch.currency ?? wallet.currency,
      })
      if (next.currency !== wallet.currency && (await this.hasLiveEntries(id))) {
        throw new CurrencyLockedError(id)
      }
      await this.db.wallets.put({
        ...wallet,
        ...next,
        archived: archived ?? wallet.archived,
        updatedAt: this.clock(),
        dirty: 1,
      })
    })
  }

  /** Tombstones a wallet that has no entries; any other wallet can only be archived. */
  async deleteWallet(id: string): Promise<void> {
    await this.db.transaction('rw', this.db.wallets, this.db.entries, async () => {
      const wallet = await this.liveWallet(id)
      if (await this.hasLiveEntries(id)) throw new WalletHasEntriesError(id)
      await this.db.wallets.put({ ...wallet, deleted: true, updatedAt: this.clock(), dirty: 1 })
    })
  }

  // ── entries (income / expense) ───────────────────────────────────────────

  /** Tags are normalized; a missing `occurredAt` becomes the save moment. */
  async addEntry(input: EntryInput): Promise<Entry> {
    const e = entryInputSchema.parse(input)
    return this.db.transaction('rw', this.db.wallets, this.db.entries, async () => {
      await this.liveWallet(e.walletId)
      const now = this.clock()
      const row: StoredEntry = {
        id: newId(),
        walletId: e.walletId,
        kind: e.kind,
        amount: e.amount,
        description: e.description,
        tags: normalizeTags(e.tags),
        occurredAt: e.occurredAt ?? now,
        transferId: null,
        deleted: false,
        createdAt: now,
        updatedAt: now,
        dirty: 1,
      }
      await this.db.entries.add(row)
      return stripEntry(row)
    })
  }

  /**
   * Edits an entry. For a transfer half the edit applies to the pair: its
   * `walletId` becomes the transfer's from (expense) or to (income) wallet,
   * and its kind cannot change.
   */
  async updateEntry(id: string, patch: Partial<EntryInput>): Promise<void> {
    await this.db.transaction('rw', this.db.wallets, this.db.entries, async () => {
      const entry = await this.liveEntry(id)
      if (entry.transferId !== null) {
        const { walletId, kind, ...shared } = patch
        if (kind !== undefined && kind !== entry.kind) throw new Error('A transfer half cannot change its kind')
        await this.writeTransfer(
          entry.transferId,
          entry.kind === 'expense' ? { ...shared, fromWalletId: walletId } : { ...shared, toWalletId: walletId },
        )
        return
      }
      const e = entryInputSchema.parse({
        walletId: entry.walletId,
        kind: entry.kind,
        amount: entry.amount,
        description: entry.description,
        tags: entry.tags,
        occurredAt: entry.occurredAt,
        ...definedOnly(patch),
      })
      if (e.walletId !== entry.walletId) await this.liveWallet(e.walletId)
      await this.db.entries.put({
        ...entry,
        walletId: e.walletId,
        kind: e.kind,
        amount: e.amount,
        description: e.description,
        tags: normalizeTags(e.tags),
        occurredAt: e.occurredAt ?? entry.occurredAt,
        updatedAt: this.clock(),
        dirty: 1,
      })
    })
  }

  /**
   * Tombstones the entry, or both halves of a transfer. Any live gold holding
   * linked to a deleted entry is unlinked in the same transaction. `undo`
   * restores the same entry rows with a fresh `updatedAt`, as long as their
   * wallets still exist.
   */
  async deleteEntry(id: string): Promise<{ undo: () => Promise<void> }> {
    const ids = await this.db.transaction('rw', this.db.entries, this.db.goldHoldings, async () => {
      const entry = await this.liveEntry(id)
      const rows =
        entry.transferId === null
          ? [entry]
          : await this.db.entries
              .where('transferId')
              .equals(entry.transferId)
              .filter((e) => !e.deleted)
              .toArray()
      const deletedIds = rows.map((row) => row.id)
      const updatedAt = this.clock()
      await this.db.entries.bulkPut(rows.map((row) => ({ ...row, deleted: true, updatedAt, dirty: 1 as const })))
      const linkedHoldings = await this.db.goldHoldings
        .where('linkedEntryId')
        .anyOf(deletedIds)
        .filter((h) => !h.deleted)
        .toArray()
      if (linkedHoldings.length > 0) {
        await this.db.goldHoldings.bulkPut(
          linkedHoldings.map((h) => ({ ...h, linkedEntryId: null, updatedAt, dirty: 1 as const })),
        )
      }
      return deletedIds
    })
    return { undo: () => this.restoreEntries(ids) }
  }

  // ── transfers (ADR-0004) ─────────────────────────────────────────────────

  /** An expense in the source and an income in the destination, sharing a `transferId`. */
  async addTransfer(input: TransferInput): Promise<{ transferId: string; expense: Entry; income: Entry }> {
    const t = transferInputSchema.parse(input)
    return this.db.transaction('rw', this.db.wallets, this.db.entries, async () => {
      const [from, to] = await Promise.all([this.liveWallet(t.fromWalletId), this.liveWallet(t.toWalletId)])
      if (from.archived) throw new WalletArchivedError(from.id)
      if (to.archived) throw new WalletArchivedError(to.id)
      if (from.currency !== to.currency) throw new TransferCurrencyMismatchError(from.currency, to.currency)
      const now = this.clock()
      const transferId = newId()
      const common = {
        amount: t.amount,
        description: t.description,
        tags: normalizeTags(t.tags),
        occurredAt: t.occurredAt ?? now,
        transferId,
        deleted: false,
        createdAt: now,
        updatedAt: now,
        dirty: 1 as const,
      }
      const expense: StoredEntry = { id: newId(), walletId: from.id, kind: 'expense', ...common }
      const income: StoredEntry = { id: newId(), walletId: to.id, kind: 'income', ...common }
      await this.db.entries.bulkAdd([expense, income])
      return { transferId, expense: stripEntry(expense), income: stripEntry(income) }
    })
  }

  /** Rewrites both halves with the same `updatedAt`. */
  async updateTransfer(transferId: string, patch: Partial<TransferInput>): Promise<void> {
    await this.db.transaction('rw', this.db.wallets, this.db.entries, () => this.writeTransfer(transferId, patch))
  }

  // ── tags ─────────────────────────────────────────────────────────────────

  /**
   * Renames a tag on every entry. When an entry already has `to`, the two
   * merge into one. Returns how many entries changed.
   */
  async renameTag(from: string, to: string): Promise<number> {
    const source = tagSchema.parse(from)
    const target = tagSchema.parse(to)
    if (source === target) return 0
    return this.rewriteTag(source, (tags) => normalizeTags(tags.map((tag) => (tag === source ? target : tag))))
  }

  /** Removes a tag from every entry; the entries stay. Returns how many entries changed. */
  async deleteTag(tag: string): Promise<number> {
    const source = tagSchema.parse(tag)
    return this.rewriteTag(source, (tags) => tags.filter((t) => t !== source))
  }

  // ── gold holdings ────────────────────────────────────────────────────────

  /**
   * Adds a gold holding, optionally recording a linked IDR wallet expense
   * atomically in the same transaction.
   */
  async addGoldHolding(input: AddGoldHoldingInput): Promise<GoldHolding> {
    const { linkedDescription, ...holdingInput } = input
    const h = goldHoldingInputSchema.parse(holdingInput)
    return this.db.transaction('rw', this.db.wallets, this.db.entries, this.db.goldHoldings, async () => {
      const now = this.clock()
      const purchasedAt = h.purchasedAt ?? now
      if (isPurchasedAtInFuture(purchasedAt, Date.parse(now))) throw new FuturePurchaseDateError(purchasedAt)

      let linkedEntryId: string | null = null
      if (h.walletId) {
        const wallet = await this.liveWallet(h.walletId)
        if (wallet.archived) throw new WalletArchivedError(wallet.id)
        if (wallet.currency !== 'IDR') throw new GoldWalletCurrencyError(wallet.currency)
        const e = entryInputSchema.parse({
          walletId: wallet.id,
          kind: 'expense',
          amount: h.buyPrice,
          description: linkedDescription ?? defaultGoldDescription(h.brand, h.weightGrams, h.note),
          tags: ['gold'],
          occurredAt: purchasedAt,
        })
        const entryRow: StoredEntry = {
          id: newId(),
          walletId: e.walletId,
          kind: 'expense',
          amount: e.amount,
          description: e.description,
          tags: normalizeTags(e.tags),
          occurredAt: e.occurredAt ?? purchasedAt,
          transferId: null,
          deleted: false,
          createdAt: now,
          updatedAt: now,
          dirty: 1,
        }
        await this.db.entries.add(entryRow)
        linkedEntryId = entryRow.id
      }

      const row: StoredGoldHolding = {
        id: newId(),
        brand: h.brand,
        weightGrams: h.weightGrams,
        buyPrice: h.buyPrice,
        purchasedAt,
        note: h.note,
        linkedEntryId,
        deleted: false,
        createdAt: now,
        updatedAt: now,
        dirty: 1,
      }
      await this.db.goldHoldings.add(row)
      return stripGoldHolding(row)
    })
  }

  /**
   * Edits a gold holding and keeps any linked IDR wallet expense in sync.
   * `walletId: null` unlinks (leaving the expense in the wallet);
   * `walletId: string` links or moves the expense to that active IDR wallet.
   */
  async updateGoldHolding(id: string, patch: GoldHoldingPatch): Promise<void> {
    const { walletId, linkedDescription, ...rest } = patch
    const nextWalletId = goldHoldingInputSchema.shape.walletId.parse(walletId)
    await this.db.transaction('rw', this.db.wallets, this.db.entries, this.db.goldHoldings, async () => {
      const holding = await this.liveGoldHolding(id)
      const h = goldHoldingInputSchema.parse({
        brand: holding.brand,
        weightGrams: holding.weightGrams,
        buyPrice: holding.buyPrice,
        purchasedAt: holding.purchasedAt,
        note: holding.note,
        ...definedOnly(rest),
      })
      const now = this.clock()
      const purchasedAt = h.purchasedAt ?? holding.purchasedAt
      if (isPurchasedAtInFuture(purchasedAt, Date.parse(now))) throw new FuturePurchaseDateError(purchasedAt)

      const existing = holding.linkedEntryId ? await this.db.entries.get(holding.linkedEntryId) : undefined
      const liveLinked = existing && !existing.deleted ? existing : null

      let linkedEntryId: string | null
      if (nextWalletId === null) {
        linkedEntryId = null
      } else if (typeof nextWalletId === 'string') {
        const wallet = await this.liveWallet(nextWalletId)
        if (wallet.archived && liveLinked?.walletId !== wallet.id) throw new WalletArchivedError(wallet.id)
        if (wallet.currency !== 'IDR') throw new GoldWalletCurrencyError(wallet.currency)

        if (liveLinked) {
          const e = entryInputSchema.parse({
            walletId: wallet.id,
            kind: 'expense',
            amount: h.buyPrice,
            description: linkedDescription ?? liveLinked.description,
            tags: liveLinked.tags,
            occurredAt: purchasedAt,
          })
          await this.db.entries.put({
            ...liveLinked,
            walletId: e.walletId,
            amount: e.amount,
            description: e.description,
            occurredAt: e.occurredAt ?? purchasedAt,
            updatedAt: now,
            dirty: 1,
          })
          linkedEntryId = liveLinked.id
        } else {
          const e = entryInputSchema.parse({
            walletId: wallet.id,
            kind: 'expense',
            amount: h.buyPrice,
            description: linkedDescription ?? defaultGoldDescription(h.brand, h.weightGrams, h.note),
            tags: ['gold'],
            occurredAt: purchasedAt,
          })
          const entryRow: StoredEntry = {
            id: newId(),
            walletId: e.walletId,
            kind: 'expense',
            amount: e.amount,
            description: e.description,
            tags: normalizeTags(e.tags),
            occurredAt: e.occurredAt ?? purchasedAt,
            transferId: null,
            deleted: false,
            createdAt: now,
            updatedAt: now,
            dirty: 1,
          }
          await this.db.entries.add(entryRow)
          linkedEntryId = entryRow.id
        }
      } else if (liveLinked) {
        const e = entryInputSchema.parse({
          walletId: liveLinked.walletId,
          kind: 'expense',
          amount: h.buyPrice,
          description: linkedDescription ?? liveLinked.description,
          tags: liveLinked.tags,
          occurredAt: purchasedAt,
        })
        await this.db.entries.put({
          ...liveLinked,
          amount: e.amount,
          description: e.description,
          occurredAt: e.occurredAt ?? purchasedAt,
          updatedAt: now,
          dirty: 1,
        })
        linkedEntryId = liveLinked.id
      } else {
        linkedEntryId = null
      }

      await this.db.goldHoldings.put({
        ...holding,
        brand: h.brand,
        weightGrams: h.weightGrams,
        buyPrice: h.buyPrice,
        purchasedAt,
        note: h.note,
        linkedEntryId,
        updatedAt: now,
        dirty: 1,
      })
    })
  }

  /**
   * Tombstones the holding and its live linked wallet expense (if any) together.
   * `undo` restores the holding and — if its wallet still exists and is IDR —
   * restores the linked expense as well.
   */
  async deleteGoldHolding(id: string): Promise<{ undo: () => Promise<void> }> {
    const deleted = await this.db.transaction('rw', this.db.entries, this.db.goldHoldings, async () => {
      const holding = await this.liveGoldHolding(id)
      const updatedAt = this.clock()
      let linkedEntryId: string | null = null
      if (holding.linkedEntryId !== null) {
        const entry = await this.db.entries.get(holding.linkedEntryId)
        if (entry && !entry.deleted) {
          await this.db.entries.put({ ...entry, deleted: true, updatedAt, dirty: 1 })
          linkedEntryId = entry.id
        }
      }
      await this.db.goldHoldings.put({ ...holding, deleted: true, updatedAt, dirty: 1 })
      return { holdingId: holding.id, linkedEntryId }
    })
    return { undo: () => this.restoreGoldHolding(deleted.holdingId, deleted.linkedEntryId) }
  }

  // ── sync helpers (steps 13 and 14) ───────────────────────────────────────

  /** Every wallet, entry, and gold holding, tombstones included, without the local `dirty` flag. */
  snapshot(): Promise<LedgerSnapshot> {
    return this.db.transaction('r', this.db.wallets, this.db.entries, this.db.goldHoldings, async () => {
      const [wallets, entries, goldHoldings] = await Promise.all([
        this.db.wallets.toArray(),
        this.db.entries.toArray(),
        this.db.goldHoldings.toArray(),
      ])
      return {
        wallets: wallets.map(stripWallet),
        entries: entries.map(stripEntry),
        goldHoldings: goldHoldings.map(stripGoldHolding),
      }
    })
  }

  /** How many wallets, entries, and gold holdings changed since the last sync. */
  pendingCount(): Promise<number> {
    return this.db.transaction('r', this.db.wallets, this.db.entries, this.db.goldHoldings, async () => {
      const [wallets, entries, goldHoldings] = await Promise.all([
        this.db.wallets.where('dirty').equals(1).count(),
        this.db.entries.where('dirty').equals(1).count(),
        this.db.goldHoldings.where('dirty').equals(1).count(),
      ])
      return wallets + entries + goldHoldings
    })
  }

  // ── internals; each runs inside the caller's transaction ─────────────────

  private async liveWallet(id: string): Promise<StoredWallet> {
    const wallet = await this.db.wallets.get(id)
    if (!wallet || wallet.deleted) throw new NotFoundError('wallet')
    return wallet
  }

  private async liveEntry(id: string): Promise<StoredEntry> {
    const entry = await this.db.entries.get(id)
    if (!entry || entry.deleted) throw new NotFoundError('entry')
    return entry
  }

  private async liveGoldHolding(id: string): Promise<StoredGoldHolding> {
    const holding = await this.db.goldHoldings.get(id)
    if (!holding || holding.deleted) throw new NotFoundError('goldHolding')
    return holding
  }

  private async hasLiveEntries(walletId: string): Promise<boolean> {
    const entry = await this.db.entries
      .where('walletId')
      .equals(walletId)
      .filter((e) => !e.deleted)
      .first()
    return entry !== undefined
  }

  private async writeTransfer(transferId: string, patch: Partial<TransferInput>): Promise<void> {
    const halves = await this.db.entries.where('transferId').equals(transferId).toArray()
    const expense = halves.find((e) => e.kind === 'expense' && !e.deleted)
    const income = halves.find((e) => e.kind === 'income' && !e.deleted)
    if (!expense || !income) throw new NotFoundError('transfer')

    const t = transferInputSchema.parse({
      fromWalletId: expense.walletId,
      toWalletId: income.walletId,
      amount: expense.amount,
      description: expense.description,
      tags: expense.tags,
      occurredAt: expense.occurredAt,
      ...definedOnly(patch),
    })
    const [from, to] = await Promise.all([this.liveWallet(t.fromWalletId), this.liveWallet(t.toWalletId)])
    // A wallet archived after the transfer was made can keep it; it just cannot join a new one.
    const current = new Set([expense.walletId, income.walletId])
    for (const wallet of [from, to]) {
      if (wallet.archived && !current.has(wallet.id)) throw new WalletArchivedError(wallet.id)
    }
    if (from.currency !== to.currency) throw new TransferCurrencyMismatchError(from.currency, to.currency)

    const common = {
      amount: t.amount,
      description: t.description,
      tags: normalizeTags(t.tags),
      occurredAt: t.occurredAt ?? expense.occurredAt,
      updatedAt: this.clock(),
      dirty: 1 as const,
    }
    await this.db.entries.bulkPut([
      { ...expense, walletId: from.id, ...common },
      { ...income, walletId: to.id, ...common },
    ])
  }

  private async restoreEntries(ids: readonly string[]): Promise<void> {
    await this.db.transaction('rw', this.db.wallets, this.db.entries, async () => {
      const rows = (await this.db.entries.bulkGet([...ids])).filter((row): row is StoredEntry => row?.deleted === true)
      if (rows.length === 0) return
      const wallets = new Map<string, StoredWallet>()
      for (const row of rows) wallets.set(row.walletId, await this.liveWallet(row.walletId))
      const currencies = new Set([...wallets.values()].map((w) => w.currency))
      if (currencies.size > 1) {
        const [fromCurrency, toCurrency] = currencies
        throw new TransferCurrencyMismatchError(fromCurrency, toCurrency)
      }
      const updatedAt = this.clock()
      await this.db.entries.bulkPut(rows.map((row) => ({ ...row, deleted: false, updatedAt, dirty: 1 as const })))
    })
  }

  private async restoreGoldHolding(holdingId: string, linkedEntryId: string | null): Promise<void> {
    await this.db.transaction('rw', this.db.wallets, this.db.entries, this.db.goldHoldings, async () => {
      const holding = await this.db.goldHoldings.get(holdingId)
      if (!holding || !holding.deleted) return
      const updatedAt = this.clock()

      let restoredEntryId: string | null = null
      if (linkedEntryId !== null) {
        const entry = await this.db.entries.get(linkedEntryId)
        if (entry && entry.deleted) {
          const wallet = await this.db.wallets.get(entry.walletId)
          if (wallet && !wallet.deleted && wallet.currency === 'IDR') {
            await this.db.entries.put({ ...entry, deleted: false, updatedAt, dirty: 1 })
            restoredEntryId = entry.id
          }
        } else if (entry && !entry.deleted) {
          restoredEntryId = entry.id
        }
      }

      await this.db.goldHoldings.put({
        ...holding,
        linkedEntryId: restoredEntryId,
        deleted: false,
        updatedAt,
        dirty: 1,
      })
    })
  }

  private rewriteTag(tag: string, rewrite: (tags: string[]) => string[]): Promise<number> {
    return this.db.transaction('rw', this.db.entries, async () => {
      const rows = await this.db.entries
        .where('tags')
        .equals(tag)
        .filter((e) => !e.deleted)
        .toArray()
      const updatedAt = this.clock()
      await this.db.entries.bulkPut(rows.map((row) => ({ ...row, tags: rewrite(row.tags), updatedAt, dirty: 1 as const })))
      return rows.length
    })
  }
}
