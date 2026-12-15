import { useId, useMemo } from 'react'
import type { ReactNode } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import type { Wallet } from '#/lib/ledger/types'
import { Sheet } from '#/features/ui/Sheet'
import { SlideSwitch } from '#/features/ui/SlideSwitch'
import { cleanFilters, dateRangePresets, matchingDatePreset } from './history-filters'
import type { DatePresetKey, HistoryFilters, HistoryTypeFilter } from './history-filters'

const GROUP_HEADING = 'mx-0.5 mb-1.5 text-[13px] font-semibold text-fg-muted'

function OptionChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`${
        active ? 'option-on font-semibold' : 'key font-medium'
      } relative inline-flex h-10 items-center gap-1.5 rounded-xl px-[13px] text-sm whitespace-nowrap after:absolute after:-inset-x-[3px] after:-inset-y-0.5`}
    >
      {children}
    </button>
  )
}

/**
 * Filter sheet for History: wallet (including archived wallets), entry type
 * (Any / Expense / Income / Transfer), multi-tag intersection, and local date
 * range with This month, Last month, and Last 30 days shortcuts.
 */
export function FilterSheet({
  filters,
  wallets,
  tags,
  today,
  matchCount,
  onChange,
  onClearAll,
  onClose,
}: {
  filters: HistoryFilters
  wallets: readonly Wallet[]
  tags: ReadonlyArray<{ tag: string; count: number }>
  today: string
  matchCount: number
  onChange: (next: HistoryFilters) => void
  onClearAll: () => void
  onClose: () => void
}) {
  const { m } = useI18n()
  const typeGroupId = useId()
  const presets = useMemo(() => dateRangePresets(today), [today])
  const activePreset = matchingDatePreset(filters.from, filters.to, presets)

  const orderedWallets = useMemo(
    () => [...wallets.filter((w) => !w.archived), ...wallets.filter((w) => w.archived)],
    [wallets],
  )

  const allTags = useMemo(
    () => [...new Set([...tags.map((t) => t.tag), ...(filters.tags ?? [])])],
    [tags, filters.tags],
  )

  function update(patch: Partial<HistoryFilters>) {
    onChange(cleanFilters({ ...filters, ...patch }))
  }

  function toggleTag(tag: string) {
    const current = filters.tags ?? []
    const nextTags = current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag]
    update({ tags: nextTags })
  }

  function togglePreset(key: DatePresetKey) {
    if (activePreset === key) update({ from: undefined, to: undefined })
    else update(presets[key])
  }

  const typeValue: 'any' | HistoryTypeFilter = filters.type ?? 'any'

  return (
    <Sheet
      title={m.history.filters}
      onClose={onClose}
      headerAction={
        <button
          type="button"
          onClick={onClearAll}
          className="inline-flex min-h-11 items-center px-1 text-sm font-semibold underline decoration-border decoration-1 underline-offset-3"
        >
          {m.history.clearAll}
        </button>
      }
    >
      <div className="mt-3">
        <h3 className={GROUP_HEADING}>{m.entries.wallet}</h3>
        <div className="flex flex-wrap items-center gap-1.5">
          <OptionChip active={filters.wallet === undefined} onClick={() => update({ wallet: undefined })}>
            {m.history.allWallets}
          </OptionChip>
          {orderedWallets.map((w) => (
            <OptionChip
              key={w.id}
              active={filters.wallet === w.id}
              onClick={() => update({ wallet: filters.wallet === w.id ? undefined : w.id })}
            >
              {w.archived ? `${w.name} (${m.history.archived})` : w.name}
            </OptionChip>
          ))}
        </div>
      </div>

      <div className="mt-3">
        <h3 id={typeGroupId} className={GROUP_HEADING}>
          {m.entries.kind}
        </h3>
        <SlideSwitch
          labelledBy={typeGroupId}
          value={typeValue}
          onChange={(next) => update({ type: next === 'any' ? undefined : next })}
          options={[
            { value: 'any', label: m.history.anyType },
            { value: 'expense', label: m.entries.expense },
            { value: 'income', label: m.entries.income },
            { value: 'transfer', label: m.entries.transfer },
          ]}
        />
      </div>

      <div className="mt-3">
        <h3 className={GROUP_HEADING}>{m.entries.tags}</h3>
        {allTags.length === 0 ? (
          <p className="mx-0.5 text-sm text-fg-muted">{m.history.noTagsYet}</p>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {allTags.map((tag) => (
              <OptionChip key={tag} active={(filters.tags ?? []).includes(tag)} onClick={() => toggleTag(tag)}>
                {tag}
              </OptionChip>
            ))}
          </div>
        )}
      </div>

      <div className="mt-3">
        <h3 className={GROUP_HEADING}>{m.history.dateRange}</h3>
        <div className="flex flex-wrap items-center gap-1.5">
          <OptionChip active={activePreset === 'thisMonth'} onClick={() => togglePreset('thisMonth')}>
            {m.history.thisMonth}
          </OptionChip>
          <OptionChip active={activePreset === 'lastMonth'} onClick={() => togglePreset('lastMonth')}>
            {m.history.lastMonth}
          </OptionChip>
          <OptionChip active={activePreset === 'last30Days'} onClick={() => togglePreset('last30Days')}>
            {m.history.last30Days}
          </OptionChip>
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mx-0.5 mb-1 block text-xs font-medium text-fg-muted">{m.history.fromDate}</span>
            <span className="slot flex min-h-11 items-center rounded-xl px-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
              <input
                type="date"
                value={filters.from ?? ''}
                max={filters.to}
                onChange={(e) => update({ from: e.target.value || undefined })}
                className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold outline-none"
              />
            </span>
          </label>
          <label className="block">
            <span className="mx-0.5 mb-1 block text-xs font-medium text-fg-muted">{m.history.toDate}</span>
            <span className="slot flex min-h-11 items-center rounded-xl px-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
              <input
                type="date"
                value={filters.to ?? ''}
                min={filters.from}
                onChange={(e) => update({ to: e.target.value || undefined })}
                className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold outline-none"
              />
            </span>
          </label>
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="ink mt-[18px] flex min-h-[52px] w-full items-center justify-center rounded-pill text-base font-bold"
      >
        {m.history.showResults(matchCount)}
      </button>
    </Sheet>
  )
}
