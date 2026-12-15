import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useI18n } from '#/lib/i18n/i18n'
import { useLedger } from '#/lib/db/ledger-context'
import type { Entry, Wallet } from '#/lib/ledger/types'
import { compareStrings } from '#/lib/ledger/compare'
import { useServices } from '#/lib/services'
import { EntryRow } from './EntryRow'
import { localDayKey } from './occurred-at'

/** Entries grouped by their local day, newest day and newest entry first. */
export function groupByDay(entries: readonly Entry[]): Array<{ day: string; entries: Entry[] }> {
  const sorted = [...entries].sort((a, b) => compareStrings(b.occurredAt, a.occurredAt))
  const groups: Array<{ day: string; entries: Entry[] }> = []
  for (const entry of sorted) {
    const day = localDayKey(entry.occurredAt)
    const last = groups[groups.length - 1]
    if (last?.day === day) last.entries.push(entry)
    else groups.push({ day, entries: [entry] })
  }
  return groups
}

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

/** The local day before `day` ('2026-03-01' → '2026-02-28'). */
function dayBefore(day: string): string {
  const [y, mo, d] = day.split('-').map(Number)
  return localDayKey(new Date(y, mo - 1, d - 1, 12).toISOString())
}

/**
 * Entries under a header per local day: "Today", "Yesterday", then the full
 * date (`Intl.DateTimeFormat`, `dateStyle: 'full'`). Rows show the wallet's
 * name when `showWallet`; `wallets` must hold every wallet the entries use,
 * archived ones included. Transfer counterparts are matched in memory first,
 * and fetched in one batch when the list shows a single wallet or slice.
 */
export function EntryList({
  entries,
  wallets,
  showWallet,
  selectedId,
  onSelect,
}: {
  entries: readonly Entry[]
  wallets: readonly Wallet[]
  showWallet: boolean
  /** Highlighted entry id in the tablet split view. */
  selectedId?: string
  /** When provided, clicking a row calls `onSelect(id)` instead of navigating. */
  onSelect?: (id: string) => void
}) {
  const { m, intlLocale } = useI18n()
  const { db } = useLedger()
  const { now } = useServices()
  const byId = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets])
  const byTransfer = useMemo(() => groupByTransferId(entries), [entries])
  const groups = useMemo(() => groupByDay(entries), [entries])
  const fullDate = useMemo(() => new Intl.DateTimeFormat(intlLocale, { dateStyle: 'full' }), [intlLocale])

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

  function otherWalletOf(entry: Entry): Wallet | undefined {
    if (entry.transferId === null) return undefined
    const other =
      byTransfer.get(entry.transferId)?.find((e) => e.id !== entry.id) ??
      loaded?.byTransfer.get(entry.transferId)?.find((e) => e.id !== entry.id)
    if (!other) return undefined
    return byId.get(other.walletId) ?? loaded?.byWallet.get(other.walletId)
  }

  const today = localDayKey(new Date(now()).toISOString())
  const yesterday = dayBefore(today)
  const label = (day: string) =>
    day === today ? m.entries.today : day === yesterday ? m.entries.yesterday : fullDate.format(new Date(`${day}T12:00:00`))

  return (
    <div>
      {groups.map((group) => (
        <section key={group.day}>
          <h3 className="mx-5 mt-4 text-[13px] font-semibold text-fg-muted md:mx-6">{label(group.day)}</h3>
          <ul className="px-5 md:px-6">
            {group.entries.map((entry) => (
              <li key={entry.id} className="[&:has(+li_[aria-current=true])>*]:border-transparent">
                <EntryRow
                  entry={entry}
                  wallet={byId.get(entry.walletId)}
                  otherWallet={otherWalletOf(entry)}
                  showWallet={showWallet}
                  selected={selectedId === entry.id}
                  onSelect={onSelect}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
