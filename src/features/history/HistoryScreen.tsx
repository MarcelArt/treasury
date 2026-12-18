import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CalendarIcon,
  RotateCcwIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  TagIcon,
  XIcon,
} from 'lucide-react'
import { useAllEntries, useTags, useWallets } from '#/lib/db/hooks'
import { useI18n } from '#/lib/i18n/i18n'
import { useServices } from '#/lib/services'
import { CrossWalletEntryView } from '#/features/entries/CrossWalletEntryTable'
import { EditEntryOverlay } from '#/features/entries/EntryOverlay'
import { localDayKey } from '#/features/entries/occurred-at'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { useIsTablet } from '#/features/shell/use-is-tablet'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { Input } from '#/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '#/components/ui/input-group'
import { Popover, PopoverContent, PopoverTrigger } from '#/components/ui/popover'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '#/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { ActiveFilterChips } from './ActiveFilterChips'
import { FilterSheet } from './FilterSheet'
import {
  cleanFilters,
  countSheetFilters,
  dateRangePresets,
  filterEntries,
  hasActiveFilters,
  matchingDatePreset,
} from './history-filters'
import type { DatePresetKey, HistoryFilters, HistoryTypeFilter } from './history-filters'

export const HISTORY_PAGE_SIZE = 100
export const SEARCH_DEBOUNCE_MS = 250

const ALL_WALLETS_VALUE = '__all__'

/**
 * Full-width global `/history` screen:
 * - Desktop & Tablet (`>= 768px`): inline compact filter bar + 5-column
 *   cross-wallet `Table` (`Date`, `Wallet`, `Description`, `Debit`, `Credit`).
 * - Phone (`< 768px`): search + Filters trigger opening a bottom `Drawer`,
 *   removable active filter chips, and compact stacked entry rows.
 * - Clicking any row sets `?entry=<id>` and opens `EditEntryOverlay` on all sizes.
 */
export function HistoryScreen({
  filters,
  onFiltersChange,
}: {
  filters: HistoryFilters
  onFiltersChange: (next: HistoryFilters, opts?: { replace?: boolean }) => void
}) {
  const { m, intlLocale } = useI18n()
  const { now } = useServices()
  const entries = useAllEntries()
  const wallets = useWallets({ includeArchived: true })
  const tags = useTags()
  const isTablet = useIsTablet()
  const [sheetOpen, setSheetOpen] = useState(false)

  const propQ = filters.q ?? ''
  const [query, setQuery] = useState(propQ)
  const [syncedQ, setSyncedQ] = useState(propQ)
  if (propQ !== syncedQ) {
    setSyncedQ(propQ)
    setQuery(propQ)
  }

  const latestFilters = useRef(filters)
  latestFilters.current = filters
  const latestOnChange = useRef(onFiltersChange)
  latestOnChange.current = onFiltersChange
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(debounceTimer.current), [])

  function handleQueryChange(nextText: string) {
    setQuery(nextText)
    clearTimeout(debounceTimer.current)
    debounceTimer.current = setTimeout(() => {
      latestOnChange.current(
        cleanFilters({
          ...latestFilters.current,
          q: nextText.trim() === '' ? undefined : nextText,
        }),
        { replace: true },
      )
    }, SEARCH_DEBOUNCE_MS)
  }

  function clearQuery() {
    clearTimeout(debounceTimer.current)
    setQuery('')
    applyFilters({ ...filters, q: undefined }, { replace: true })
  }

  function applyFilters(next: HistoryFilters, opts?: { replace?: boolean }) {
    onFiltersChange(cleanFilters(next), opts)
  }

  function clearAll() {
    clearTimeout(debounceTimer.current)
    setQuery('')
    applyFilters({ entry: filters.entry })
  }

  // Changing any filter resets pagination back to 100; selecting an entry does not.
  const filterKey = JSON.stringify([
    filters.wallet ?? null,
    filters.type ?? null,
    filters.tags ?? null,
    filters.from ?? null,
    filters.to ?? null,
    filters.q ?? null,
  ])
  const [limit, setLimit] = useState(HISTORY_PAGE_SIZE)
  const [lastFilterKey, setLastFilterKey] = useState(filterKey)
  if (filterKey !== lastFilterKey) {
    setLastFilterKey(filterKey)
    setLimit(HISTORY_PAGE_SIZE)
  }

  const filtered = useMemo(() => (entries ? filterEntries(entries, filters) : []), [entries, filters])
  const shown = useMemo(() => filtered.slice(0, limit), [filtered, limit])

  const today = localDayKey(new Date(now()).toISOString())
  const presets = useMemo(() => dateRangePresets(today), [today])
  const activePreset = matchingDatePreset(filters.from, filters.to, presets)
  const shortDate = useMemo(() => new Intl.DateTimeFormat(intlLocale, { dateStyle: 'medium' }), [intlLocale])
  const formatYmd = (ymd: string) => shortDate.format(new Date(`${ymd}T12:00:00`))

  const orderedWallets = useMemo(() => {
    const list = wallets ?? []
    return [...list.filter((w) => !w.archived), ...list.filter((w) => w.archived)]
  }, [wallets])

  const allTags = useMemo(
    () => [...new Set([...(tags ?? []).map((t) => t.tag), ...(filters.tags ?? [])])],
    [tags, filters.tags],
  )

  const badgeCount = countSheetFilters(filters)
  const filteredEmpty = hasActiveFilters(filters)
  const selectedTags = filters.tags ?? []
  const hasDateFilter = Boolean(filters.from || filters.to)
  const typeValue: 'any' | HistoryTypeFilter = filters.type ?? 'any'

  const dateLabel = activePreset
    ? m.history[activePreset]
    : filters.from && filters.to
      ? `${formatYmd(filters.from)} – ${formatYmd(filters.to)}`
      : filters.from
        ? m.history.fromChip(formatYmd(filters.from))
        : filters.to
          ? m.history.untilChip(formatYmd(filters.to))
          : m.history.dateRange

  function toggleTag(tag: string) {
    const nextTags = selectedTags.includes(tag) ? selectedTags.filter((t) => t !== tag) : [...selectedTags, tag]
    applyFilters({ ...filters, tags: nextTags })
  }

  function togglePreset(key: DatePresetKey) {
    if (activePreset === key) applyFilters({ ...filters, from: undefined, to: undefined })
    else applyFilters({ ...filters, ...presets[key] })
  }

  return (
    <div className="flex min-w-0 flex-col">
      <ScreenHeader title={m.nav.history} />

      <div className="flex min-w-0 flex-col gap-3 p-3 md:p-4">
        {isTablet ? (
          <div className="flex flex-wrap items-center gap-2">
            <InputGroup className="h-8 w-48 lg:w-60">
              <InputGroupAddon align="inline-start">
                <SearchIcon className="size-3.5" aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                placeholder={m.history.searchPlaceholder}
                aria-label={m.history.searchPlaceholder}
                autoComplete="off"
                spellCheck={false}
                className="text-[13px]"
              />
              {query !== '' && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton size="icon-xs" aria-label={m.history.clearAll} onClick={clearQuery}>
                    <XIcon className="size-3" aria-hidden="true" />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>

            <Select
              value={filters.wallet ?? ALL_WALLETS_VALUE}
              onValueChange={(value) =>
                applyFilters({ ...filters, wallet: value === ALL_WALLETS_VALUE ? undefined : value })
              }
            >
              <SelectTrigger aria-label={m.entries.wallet} className="h-8 min-w-[150px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_WALLETS_VALUE}>{m.history.allWallets}</SelectItem>
                  {orderedWallets.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.archived ? `${w.name} (${m.history.archived})` : w.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              aria-label={m.entries.kind}
              value={typeValue}
              onValueChange={(next) => {
                if (!next) return
                applyFilters({ ...filters, type: next === 'any' ? undefined : (next as HistoryTypeFilter) })
              }}
            >
              <ToggleGroupItem value="any">{m.history.anyType}</ToggleGroupItem>
              <ToggleGroupItem value="expense">{m.entries.expense}</ToggleGroupItem>
              <ToggleGroupItem value="income">{m.entries.income}</ToggleGroupItem>
              <ToggleGroupItem value="transfer">{m.entries.transfer}</ToggleGroupItem>
            </ToggleGroup>

            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" variant={hasDateFilter ? 'secondary' : 'outline'} size="sm" className="h-8">
                  <CalendarIcon className="size-3.5" aria-hidden="true" />
                  <span>{dateLabel}</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-76 p-3">
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {(['thisMonth', 'lastMonth', 'last30Days'] as const).map((key) => (
                      <Button
                        key={key}
                        type="button"
                        variant={activePreset === key ? 'secondary' : 'outline'}
                        size="sm"
                        aria-pressed={activePreset === key}
                        onClick={() => togglePreset(key)}
                      >
                        {m.history[key]}
                      </Button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="text-xs font-medium text-muted-foreground">{m.history.fromDate}</span>
                      <Input
                        type="date"
                        aria-label={m.history.fromDate}
                        value={filters.from ?? ''}
                        max={filters.to}
                        onChange={(e) => applyFilters({ ...filters, from: e.target.value || undefined })}
                        className="h-8 text-xs"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-xs font-medium text-muted-foreground">{m.history.toDate}</span>
                      <Input
                        type="date"
                        aria-label={m.history.toDate}
                        value={filters.to ?? ''}
                        min={filters.from}
                        onChange={(e) => applyFilters({ ...filters, to: e.target.value || undefined })}
                        className="h-8 text-xs"
                      />
                    </label>
                  </div>
                  {hasDateFilter && (
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => applyFilters({ ...filters, from: undefined, to: undefined })}
                      >
                        <XIcon className="size-3" aria-hidden="true" />
                        {m.wallets.ledger.reset}
                      </Button>
                    </div>
                  )}
                </div>
              </PopoverContent>
            </Popover>

            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant={selectedTags.length > 0 ? 'secondary' : 'outline'}
                  size="sm"
                  className="h-8"
                >
                  <TagIcon className="size-3.5" aria-hidden="true" />
                  <span>{m.entries.tags}</span>
                  {selectedTags.length > 0 && (
                    <Badge variant="outline" className="ml-0.5 px-1.5 py-0 text-xs">
                      {selectedTags.length}
                    </Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-64 p-3">
                {allTags.length === 0 ? (
                  <p className="text-xs text-muted-foreground">{m.history.noTagsYet}</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {allTags.map((tag) => {
                      const active = selectedTags.includes(tag)
                      return (
                        <Button
                          key={tag}
                          type="button"
                          variant={active ? 'secondary' : 'outline'}
                          size="xs"
                          aria-pressed={active}
                          onClick={() => toggleTag(tag)}
                        >
                          {tag}
                        </Button>
                      )
                    })}
                  </div>
                )}
              </PopoverContent>
            </Popover>

            {filteredEmpty && (
              <Button type="button" variant="ghost" size="sm" className="h-8 text-muted-foreground" onClick={clearAll}>
                <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                <span>{m.history.clearAll}</span>
              </Button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <InputGroup className="h-10 flex-1">
                <InputGroupAddon align="inline-start">
                  <SearchIcon className="size-4" aria-hidden="true" />
                </InputGroupAddon>
                <InputGroupInput
                  type="search"
                  value={query}
                  onChange={(e) => handleQueryChange(e.target.value)}
                  placeholder={m.history.searchPlaceholder}
                  aria-label={m.history.searchPlaceholder}
                  autoComplete="off"
                  spellCheck={false}
                />
                {query !== '' && (
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton size="icon-xs" aria-label={m.history.clearAll} onClick={clearQuery}>
                      <XIcon className="size-3.5" aria-hidden="true" />
                    </InputGroupButton>
                  </InputGroupAddon>
                )}
              </InputGroup>

              <Button
                type="button"
                variant={badgeCount > 0 ? 'secondary' : 'outline'}
                className="h-10 gap-1.5 px-3"
                aria-haspopup="dialog"
                onClick={() => setSheetOpen(true)}
              >
                <SlidersHorizontalIcon className="size-4" aria-hidden="true" />
                <span>{m.history.filters}</span>
                {badgeCount > 0 && (
                  <Badge variant="outline" className="px-1.5 py-0 text-xs">
                    {badgeCount}
                  </Badge>
                )}
              </Button>
            </div>

            <ActiveFilterChips
              filters={filters}
              wallets={wallets ?? []}
              today={today}
              onChange={(next) => applyFilters(next)}
              onClearAll={clearAll}
            />
          </div>
        )}

        {entries && wallets && (
          <>
            {filtered.length > 0 ? (
              <div className="flex flex-col gap-2">
                <p className="text-xs font-medium text-muted-foreground">{m.history.entryCount(filtered.length)}</p>
                <CrossWalletEntryView
                  entries={shown}
                  wallets={wallets}
                  totalCount={filtered.length}
                  selectedId={filters.entry}
                  onSelectEntry={(id) => applyFilters({ ...filters, entry: id })}
                  onShowMore={() => setLimit((n) => n + HISTORY_PAGE_SIZE)}
                />
              </div>
            ) : (
              <Card className="items-center gap-3 p-6 text-center">
                <p className="text-sm text-muted-foreground">{filteredEmpty ? m.history.noMatch : m.history.noEntries}</p>
                {filteredEmpty && (
                  <Button type="button" variant="outline" size="sm" onClick={clearAll}>
                    {m.history.clearAll}
                  </Button>
                )}
              </Card>
            )}
          </>
        )}
      </div>

      <EditEntryOverlay
        entryId={filters.entry}
        open={Boolean(filters.entry)}
        onOpenChange={(open) => {
          if (!open) applyFilters({ ...filters, entry: undefined }, { replace: true })
        }}
      />

      {sheetOpen && (
        <FilterSheet
          filters={filters}
          wallets={wallets ?? []}
          tags={tags ?? []}
          today={today}
          matchCount={filtered.length}
          onChange={(next) => applyFilters(next)}
          onClearAll={clearAll}
          onClose={() => setSheetOpen(false)}
        />
      )}
    </div>
  )
}
