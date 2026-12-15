import { useMemo } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import type { Wallet } from '#/lib/ledger/types'
import { Icon } from '#/features/ui/Icon'
import { cleanFilters, dateRangePresets, matchingDatePreset } from './history-filters'
import type { HistoryFilters } from './history-filters'

interface FilterChip {
  key: string
  label: string
  onRemove: () => void
}

/**
 * Active filter chips shown below the History search bar. Each chip removes its
 * own filter, and "Clear all" resets every filter at once.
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
      rangeLabel = filters.from === filters.to ? formatDay(filters.from) : `${formatDay(filters.from)} – ${formatDay(filters.to)}`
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
    <div className="mx-4 mt-2 flex flex-wrap items-center gap-1.5 md:mx-6">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.onRemove}
          className="option-on relative inline-flex h-[34px] items-center gap-1 rounded-chip pr-[7px] pl-[11px] text-sm font-semibold whitespace-nowrap after:absolute after:-inset-x-[3px] after:-inset-y-[5px]"
        >
          <span>{chip.label}</span>
          <Icon name="x" size={15} strokeWidth={2.25} />
        </button>
      ))}
      <button
        type="button"
        onClick={onClearAll}
        className="relative ml-1 inline-flex min-h-[34px] items-center px-1 text-sm font-semibold underline decoration-border decoration-1 underline-offset-3 after:absolute after:-inset-x-1 after:-inset-y-[5px]"
      >
        {m.history.clearAll}
      </button>
    </div>
  )
}
