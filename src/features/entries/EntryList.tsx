import { useMemo } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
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

/** The local day before `day` ('2026-03-01' → '2026-02-28'). */
function dayBefore(day: string): string {
  const [y, mo, d] = day.split('-').map(Number)
  return localDayKey(new Date(y, mo - 1, d - 1, 12).toISOString())
}

/**
 * Entries under a header per local day: "Today", "Yesterday", then the full
 * date (`Intl.DateTimeFormat`, `dateStyle: 'full'`). Rows show the wallet's
 * name when `showWallet`; `wallets` must hold every wallet the entries use,
 * archived ones included.
 */
export function EntryList({
  entries,
  wallets,
  showWallet,
}: {
  entries: readonly Entry[]
  wallets: readonly Wallet[]
  showWallet: boolean
}) {
  const { m, intlLocale } = useI18n()
  const { now } = useServices()
  const byId = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets])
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
              <li key={entry.id}>
                <EntryRow entry={entry} wallet={byId.get(entry.walletId)} showWallet={showWallet} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
