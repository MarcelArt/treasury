import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useLedger } from '#/lib/db/ledger-context'
import type { Entry, Wallet } from '#/lib/ledger/types'

/** Transfer halves indexed by `transferId`, so each row finds its counterpart in O(1). */
export function groupByTransferId(entries: readonly Entry[]): Map<string, Entry[]> {
  const byTransfer = new Map<string, Entry[]>()
  for (const entry of entries) {
    if (entry.transferId === null) continue
    const list = byTransfer.get(entry.transferId)
    if (list) list.push(entry)
    else byTransfer.set(entry.transferId, [entry])
  }
  return byTransfer
}

/**
 * Resolves the counterpart wallet for every transfer half in `entries`.
 * Checks in-memory `entries` and `wallets` first (O(1)), then fetches any
 * missing transfer halves and wallets in one Dexie batch (needed on single-wallet
 * or paginated views).
 */
export function useTransferCounterparts(
  entries: readonly Entry[],
  wallets: readonly Wallet[],
): Map<string, Wallet> {
  const { db } = useLedger()
  const byId = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets])
  const byTransfer = useMemo(() => groupByTransferId(entries), [entries])

  const missingTransferIds = useMemo(() => {
    const ids = new Set<string>()
    for (const entry of entries) {
      if (entry.transferId === null) continue
      const other = byTransfer.get(entry.transferId)?.find((e) => e.id !== entry.id)
      if (!other || !byId.has(other.walletId)) ids.add(entry.transferId)
    }
    return [...ids].sort()
  }, [entries, byTransfer, byId])
  const missingKey = missingTransferIds.join(',')

  const loaded = useLiveQuery(async () => {
    if (missingTransferIds.length === 0) return null
    const halves = await db.entries
      .where('transferId')
      .anyOf(missingTransferIds)
      .filter((e) => !e.deleted)
      .toArray()
    const walletIds = [...new Set(halves.map((e) => e.walletId).filter((id) => !byId.has(id)))]
    const extraWallets = await db.wallets.bulkGet(walletIds)
    return {
      byTransfer: groupByTransferId(halves),
      byWallet: new Map(
        extraWallets.filter((w): w is NonNullable<typeof w> => w !== undefined && !w.deleted).map((w) => [w.id, w]),
      ),
    }
  }, [db, missingKey, byId])

  return useMemo(() => {
    const map = new Map<string, Wallet>()
    for (const entry of entries) {
      if (entry.transferId === null) continue
      const other =
        byTransfer.get(entry.transferId)?.find((e) => e.id !== entry.id) ??
        loaded?.byTransfer.get(entry.transferId)?.find((e) => e.id !== entry.id)
      if (!other) continue
      const otherWallet = byId.get(other.walletId) ?? loaded?.byWallet.get(other.walletId)
      if (otherWallet) map.set(entry.id, otherWallet)
    }
    return map
  }, [entries, byTransfer, byId, loaded])
}
