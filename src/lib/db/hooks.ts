import Dexie from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import type { GoldHolding } from '#/lib/gold/types'
import { compareStrings } from '#/lib/ledger/compare'
import { collectTags } from '#/lib/ledger/tags'
import type { Entry, Wallet } from '#/lib/ledger/types'
import { useLedger } from './ledger-context'

/*
 * Live reads of the local copy. Each hook returns `undefined` while loading
 * and re-renders when the data changes. None of them returns tombstones.
 * Rows still carry the local `dirty` flag; the types hide it.
 */

const byName = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })

/** Active wallets sorted by name; archived ones too when asked. */
export function useWallets(opts: { includeArchived?: boolean } = {}): Wallet[] | undefined {
  const { db } = useLedger()
  const includeArchived = opts.includeArchived ?? false
  return useLiveQuery(async () => {
    const wallets = await db.wallets.filter((w) => !w.deleted && (includeArchived || !w.archived)).toArray()
    return wallets.sort((a, b) => byName.compare(a.name, b.name) || compareStrings(a.id, b.id))
  }, [db, includeArchived])
}

/** `null` when the wallet does not exist or was deleted. */
export function useWallet(id: string): Wallet | null | undefined {
  const { db } = useLedger()
  return useLiveQuery(async () => {
    const wallet = await db.wallets.get(id)
    return wallet && !wallet.deleted ? wallet : null
  }, [db, id])
}

/** Every entry, newest `occurredAt` first. */
export function useAllEntries(): Entry[] | undefined {
  const { db } = useLedger()
  return useLiveQuery(
    () =>
      db.entries
        .orderBy('occurredAt')
        .reverse()
        .filter((e) => !e.deleted)
        .toArray(),
    [db],
  )
}

/** One wallet's entries, newest `occurredAt` first. */
export function useEntries(walletId: string): Entry[] | undefined {
  const { db } = useLedger()
  return useLiveQuery(
    () =>
      db.entries
        .where('[walletId+occurredAt]')
        .between([walletId, Dexie.minKey], [walletId, Dexie.maxKey])
        .reverse()
        .filter((e) => !e.deleted)
        .toArray(),
    [db, walletId],
  )
}

/** `null` when the entry does not exist or was deleted. */
export function useEntry(id: string): Entry | null | undefined {
  const { db } = useLedger()
  return useLiveQuery(async () => {
    const entry = await db.entries.get(id)
    return entry && !entry.deleted ? entry : null
  }, [db, id])
}

/** Both halves of a transfer; `null` for no transfer or when the pair is gone. */
export function useTransferPair(transferId: string | null): { expense: Entry; income: Entry } | null | undefined {
  const { db } = useLedger()
  const pair = useLiveQuery(async () => {
    if (transferId === null) return null
    const halves = await db.entries
      .where('transferId')
      .equals(transferId)
      .filter((e) => !e.deleted)
      .toArray()
    const expense = halves.find((e) => e.kind === 'expense')
    const income = halves.find((e) => e.kind === 'income')
    return expense && income ? { expense, income } : null
  }, [db, transferId])
  return transferId === null ? null : pair
}

/** Every gold holding, newest `purchasedAt` first. */
export function useGoldHoldings(): GoldHolding[] | undefined {
  const { db } = useLedger()
  return useLiveQuery(
    () =>
      db.goldHoldings
        .orderBy('purchasedAt')
        .reverse()
        .filter((h) => !h.deleted)
        .toArray(),
    [db],
  )
}

/** `null` when the gold holding does not exist or was deleted. */
export function useGoldHolding(id: string): GoldHolding | null | undefined {
  const { db } = useLedger()
  return useLiveQuery(async () => {
    const holding = await db.goldHoldings.get(id)
    return holding && !holding.deleted ? holding : null
  }, [db, id])
}

/** Live gold holdings linked to a wallet expense, keyed by `linkedEntryId`. */
export function useLinkedGoldHoldingsByEntryId(): Map<string, GoldHolding> | undefined {
  const { db } = useLedger()
  return useLiveQuery(async () => {
    const holdings = await db.goldHoldings.filter((h) => !h.deleted && h.linkedEntryId !== null).toArray()
    return new Map(holdings.map((h) => [h.linkedEntryId as string, h]))
  }, [db])
}

/** Wallets, entries, and gold holdings that changed since the last sync. */
export function usePendingCount(): number | undefined {
  const { db } = useLedger()
  return useLiveQuery(async () => {
    const [wallets, entries, goldHoldings] = await Promise.all([
      db.wallets.where('dirty').equals(1).count(),
      db.entries.where('dirty').equals(1).count(),
      db.goldHoldings.where('dirty').equals(1).count(),
    ])
    return wallets + entries + goldHoldings
  }, [db])
}

/** Every tag in use with its entry count, most used first. */
export function useTags(): Array<{ tag: string; count: number }> | undefined {
  const { db } = useLedger()
  return useLiveQuery(async () => collectTags(await db.entries.filter((e) => !e.deleted).toArray()), [db])
}
