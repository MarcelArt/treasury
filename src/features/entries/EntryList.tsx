import { useMemo } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import type { Entry, Wallet } from '#/lib/ledger/types'
import { compareStrings } from '#/lib/ledger/compare'
import { useServices } from '#/lib/services'
import { EntryRow } from './EntryRow'
import { localDayKey } from './occurred-at'
import { groupByTransferId, useTransferCounterparts } from './use-transfer-counterparts'

export { groupByTransferId }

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
  const { now } = useServices()
  const byId = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets])
  const counterparts = useTransferCounterparts(entries, wallets)
  const groups = useMemo(() => groupByDay(entries), [entries])
  const fullDate = useMemo(() => new Intl.DateTimeFormat(intlLocale, { dateStyle: 'full' }), [intlLocale])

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
                  otherWallet={counterparts.get(entry.id)}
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
