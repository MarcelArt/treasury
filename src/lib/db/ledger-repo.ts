import { z } from 'zod'
import { newId, nowIso } from '#/lib/ledger/ids'
import { entryInputSchema, transferInputSchema, walletInputSchema } from '#/lib/ledger/schema'
import type { EntryInput, TransferInput, WalletInput } from '#/lib/ledger/schema'
import { normalizeTag, normalizeTags } from '#/lib/ledger/tags'
import type { Entry, LedgerSnapshot, Wallet } from '#/lib/ledger/types'
import type { LedgerDb, StoredEntry, StoredWallet } from './ledger-db'

export class NotFoundError extends Error {
  constructor(readonly what: 'wallet' | 'entry' | 'transfer') {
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

/** A transfer can only move money into or out of an active wallet. */
export class WalletArchivedError extends Error {
  constructor(readonly walletId: string) {
    super('An archived wallet cannot take part in a new transfer')
    this.name = 'WalletArchivedError'
  }
}

export type WalletPatch = Partial<WalletInput> & { archived?: boolean }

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
   * Tombstones the entry, or both halves of a transfer. `undo` restores the
   * same rows with a fresh `updatedAt`, as long as their wallets still exist.
   */
  async deleteEntry(id: string): Promise<{ undo: () => Promise<void> }> {
    const ids = await this.db.transaction('rw', this.db.entries, async () => {
      const entry = await this.liveEntry(id)
      const rows =
        entry.transferId === null
          ? [entry]
          : await this.db.entries
              .where('transferId')
              .equals(entry.transferId)
              .filter((e) => !e.deleted)
              .toArray()
      const updatedAt = this.clock()
      await this.db.entries.bulkPut(rows.map((row) => ({ ...row, deleted: true, updatedAt, dirty: 1 as const })))
      return rows.map((row) => row.id)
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

  // ── sync helpers (steps 13 and 14) ───────────────────────────────────────

  /** Every wallet and entry, tombstones included, without the local `dirty` flag. */
  snapshot(): Promise<LedgerSnapshot> {
    return this.db.transaction('r', this.db.wallets, this.db.entries, async () => {
      const [wallets, entries] = await Promise.all([this.db.wallets.toArray(), this.db.entries.toArray()])
      return { wallets: wallets.map(stripWallet), entries: entries.map(stripEntry), goldHoldings: [] }
    })
  }

  /** How many wallets and entries changed since the last sync. */
  pendingCount(): Promise<number> {
    return this.db.transaction('r', this.db.wallets, this.db.entries, async () => {
      const [wallets, entries] = await Promise.all([
        this.db.wallets.where('dirty').equals(1).count(),
        this.db.entries.where('dirty').equals(1).count(),
      ])
      return wallets + entries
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
