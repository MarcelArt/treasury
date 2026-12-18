import { useMemo } from 'react'
import { XIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import type { Wallet } from '#/lib/ledger/types'
import { Button } from '#/components/ui/button'
import { cleanFilters, dateRangePresets, matchingDatePreset } from './history-filters'
import type { HistoryFilters } from './history-filters'

interface FilterChip {
  key: string
  label: string
  onRemove: () => void
}

/**
 * Removable active filter chips shown below the History search bar on phones.
 * Each chip removes its own filter, and "Clear all" resets every filter at once.
 */
export function ActiveFilterChips({
  filters,
  wallets,
  today,
  onChange,
  onClearAll,
}: {
  filters: HistoryFilters
  wallets: readonly Wallet[]
  today: string
  onChange: (next: HistoryFilters) => void
  onClearAll: () => void
}) {
  const { m, intlLocale } = useI18n()
  const presets = useMemo(() => dateRangePresets(today), [today])
  const mediumDate = useMemo(() => new Intl.DateTimeFormat(intlLocale, { dateStyle: 'medium' }), [intlLocale])

  const formatDay = (ymd: string) => mediumDate.format(new Date(`${ymd}T12:00:00`))

  const chips: FilterChip[] = []

  if (filters.wallet) {
    const wallet = wallets.find((w) => w.id === filters.wallet)
    chips.push({
      key: `wallet:${filters.wallet}`,
      label: wallet ? wallet.name : filters.wallet,
      onRemove: () => onChange(cleanFilters({ ...filters, wallet: undefined })),
    })
  }

  if (filters.type) {
    const typeLabel =
      filters.type === 'income'
        ? m.entries.income
        : filters.type === 'expense'
          ? m.entries.expense
          : m.entries.transfer
    chips.push({
      key: `type:${filters.type}`,
      label: typeLabel,
      onRemove: () => onChange(cleanFilters({ ...filters, type: undefined })),
    })
  }

  for (const tag of filters.tags ?? []) {
    chips.push({
      key: `tag:${tag}`,
      label: tag,
      onRemove: () =>
        onChange(cleanFilters({ ...filters, tags: (filters.tags ?? []).filter((t) => t !== tag) })),
    })
  }

  if (filters.from || filters.to) {
    const preset = matchingDatePreset(filters.from, filters.to, presets)
    let rangeLabel: string
    if (preset === 'thisMonth') {
      rangeLabel = m.history.thisMonth
    } else if (preset === 'lastMonth') {
      rangeLabel = m.history.lastMonth
    } else if (preset === 'last30Days') {
      rangeLabel = m.history.last30Days
    } else if (filters.from && filters.to) {
      rangeLabel =
        filters.from === filters.to ? formatDay(filters.from) : `${formatDay(filters.from)} – ${formatDay(filters.to)}`
    } else if (filters.from) {
      rangeLabel = m.history.fromChip(formatDay(filters.from))
    } else {
      rangeLabel = m.history.untilChip(formatDay(filters.to!))
    }

    chips.push({
      key: 'range',
      label: rangeLabel,
      onRemove: () => onChange(cleanFilters({ ...filters, from: undefined, to: undefined })),
    })
  }

  if (chips.length === 0) return null

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {chips.map((chip) => (
        <Button key={chip.key} type="button" variant="secondary" size="xs" onClick={chip.onRemove}>
          <span>{chip.label}</span>
          <XIcon className="size-3" aria-hidden="true" />
        </Button>
      ))}
      <Button type="button" variant="ghost" size="xs" onClick={onClearAll} className="text-muted-foreground">
        {m.history.clearAll}
      </Button>
    </div>
  )
}
