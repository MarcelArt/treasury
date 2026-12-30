import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CalendarIcon,
  DownloadIcon,
  RotateCcwIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  TagIcon,
  XIcon,
} from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { cleanWalletLedgerSearch } from '#/lib/ledger/accounting'
import type { WalletLedgerSearch } from '#/lib/ledger/accounting'
import { DatePresetSwitch } from '#/features/history/DatePresetSwitch'
import { dateRangePresets, matchingDatePreset } from '#/features/history/history-filters'
import type { DatePresetKey } from '#/features/history/history-filters'
import { useIsTablet } from '#/features/shell/use-is-tablet'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '#/components/ui/drawer'
import { Input } from '#/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '#/components/ui/input-group'
import { Popover, PopoverContent, PopoverTrigger } from '#/components/ui/popover'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'

export const WALLET_SEARCH_DEBOUNCE_MS = 250

export interface WalletFilterBarProps {
  search: WalletLedgerSearch
  tags: ReadonlyArray<{ tag: string; count: number }>
  today: string
  matchCount: number
  onSearchChange: (next: WalletLedgerSearch, opts?: { replace?: boolean }) => void
  /** Opens the Excel export; without it there is no Export button. */
  onExport?: () => void
}

type TypeOption = 'any' | 'income' | 'expense' | 'transfer'

/** Counts active URL filters (date range, type, each tag) excluding text search and sort. */
function countNonQueryFilters(search: WalletLedgerSearch): number {
  let count = 0
  if (search.from || search.to) count += 1
  if (search.type) count += 1
  if (search.tags) count += search.tags.length
  return count
}

/**
 * URL-backed filter toolbar for `/wallets/$walletId`:
 * - Desktop & Tablet (`>= 768px`): inline compact bar with debounced search,
 *   Date Range presets + custom `from`–`to` Popover, Type ToggleGroup, Tags
 *   Popover, Sort button, Reset, and Export.
 * - Phone (`< 768px`): compact search + Filters trigger opening a bottom Drawer
 *   + an Export icon button, plus removable active filter chips.
 */
export function WalletFilterBar({
  search,
  tags,
  today,
  matchCount,
  onSearchChange,
  onExport,
}: WalletFilterBarProps) {
  const { m, intlLocale } = useI18n()
  const isTablet = useIsTablet()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const propQ = search.q ?? ''
  const [query, setQuery] = useState(propQ)
  const [syncedQ, setSyncedQ] = useState(propQ)
  if (propQ !== syncedQ) {
    setSyncedQ(propQ)
    setQuery(propQ)
  }

  const latestSearch = useRef(search)
  latestSearch.current = search
  const latestOnChange = useRef(onSearchChange)
  latestOnChange.current = onSearchChange
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(debounceTimer.current), [])

  const presets = useMemo(() => dateRangePresets(today), [today])
  const activePreset = matchingDatePreset(search.from, search.to, presets)
  const shortDate = useMemo(() => new Intl.DateTimeFormat(intlLocale, { dateStyle: 'medium' }), [intlLocale])
  const formatYmd = (ymd: string) => shortDate.format(new Date(`${ymd}T12:00:00`))

  const allTags = useMemo(
    () => [...new Set([...tags.map((t) => t.tag), ...(search.tags ?? [])])],
    [tags, search.tags],
  )

  function update(patch: Partial<WalletLedgerSearch>, opts?: { replace?: boolean }) {
    onSearchChange(cleanWalletLedgerSearch({ ...search, ...patch }), opts)
  }

  function handleQueryChange(nextText: string) {
    setQuery(nextText)
    clearTimeout(debounceTimer.current)
    debounceTimer.current = setTimeout(() => {
      latestOnChange.current(
        cleanWalletLedgerSearch({
          ...latestSearch.current,
          q: nextText.trim() === '' ? undefined : nextText,
        }),
        { replace: true },
      )
    }, WALLET_SEARCH_DEBOUNCE_MS)
  }

  function clearQuery() {
    clearTimeout(debounceTimer.current)
    setQuery('')
    update({ q: undefined }, { replace: true })
  }

  function resetAll() {
    clearTimeout(debounceTimer.current)
    setQuery('')
    onSearchChange(cleanWalletLedgerSearch({ add: search.add, entry: search.entry }))
  }

  function toggleTag(tag: string) {
    const current = search.tags ?? []
    const nextTags = current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag]
    update({ tags: nextTags })
  }

  function selectPreset(key: DatePresetKey | null) {
    update(key ? presets[key] : { from: undefined, to: undefined })
  }

  const sort = search.sort ?? 'desc'
  const selectedTags = search.tags ?? []
  const hasDateFilter = Boolean(search.from || search.to)
  const filterCount = countNonQueryFilters(search)
  const hasAnyFilter = filterCount > 0 || Boolean(search.q?.trim()) || sort === 'asc'

  const dateLabel = activePreset
    ? m.history[activePreset]
    : search.from && search.to
      ? `${formatYmd(search.from)} – ${formatYmd(search.to)}`
      : search.from
        ? m.history.fromChip(formatYmd(search.from))
        : search.to
          ? m.history.untilChip(formatYmd(search.to))
          : m.history.dateRange

  const typeValue: TypeOption = search.type ?? 'any'

  const dateRangeControls = (
    <div className="flex flex-col gap-3">
      <DatePresetSwitch value={activePreset} onChange={selectPreset} />
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">{m.history.fromDate}</span>
          <Input
            type="date"
            aria-label={m.history.fromDate}
            value={search.from ?? ''}
            max={search.to}
            onChange={(e) => update({ from: e.target.value || undefined })}
            className="h-9 text-xs"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted-foreground">{m.history.toDate}</span>
          <Input
            type="date"
            aria-label={m.history.toDate}
            value={search.to ?? ''}
            min={search.from}
            onChange={(e) => update({ to: e.target.value || undefined })}
            className="h-9 text-xs"
          />
        </label>
      </div>
      {hasDateFilter && (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => update({ from: undefined, to: undefined })}
          >
            <XIcon className="size-3" aria-hidden="true" />
            {m.wallets.ledger.reset}
          </Button>
        </div>
      )}
    </div>
  )

  if (isTablet) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="h-9 w-48 lg:w-60">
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
            className="text-[14px]"
          />
          {query !== '' && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton size="icon-xs" aria-label={m.history.clearAll} onClick={clearQuery}>
                <XIcon className="size-3" aria-hidden="true" />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>

        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" variant={hasDateFilter ? 'secondary' : 'outline'} size="sm" className="h-9">
              <CalendarIcon className="size-3.5" aria-hidden="true" />
              <span>{dateLabel}</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-76 p-3">
            {dateRangeControls}
          </PopoverContent>
        </Popover>

        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          aria-label={m.entries.kind}
          value={typeValue}
          onValueChange={(next) => {
            if (!next) return
            update({ type: next === 'any' ? undefined : (next as WalletLedgerSearch['type']) })
          }}
        >
          <ToggleGroupItem value="any">{m.history.anyType}</ToggleGroupItem>
          <ToggleGroupItem value="income">{m.entries.income}</ToggleGroupItem>
          <ToggleGroupItem value="expense">{m.entries.expense}</ToggleGroupItem>
          <ToggleGroupItem value="transfer">{m.entries.transfer}</ToggleGroupItem>
        </ToggleGroup>

        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant={selectedTags.length > 0 ? 'secondary' : 'outline'}
              size="sm"
              className="h-9"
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

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9"
          onClick={() => update({ sort: sort === 'asc' ? 'desc' : 'asc' })}
        >
          {sort === 'asc' ? (
            <ArrowUpIcon className="size-3.5" aria-hidden="true" />
          ) : (
            <ArrowDownIcon className="size-3.5" aria-hidden="true" />
          )}
          <span>{sort === 'asc' ? m.wallets.ledger.sortOldest : m.wallets.ledger.sortNewest}</span>
        </Button>

        {hasAnyFilter && (
          <Button type="button" variant="ghost" size="sm" className="h-9 text-muted-foreground" onClick={resetAll}>
            <RotateCcwIcon className="size-3.5" aria-hidden="true" />
            <span>{m.wallets.ledger.reset}</span>
          </Button>
        )}

        {onExport && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="ml-auto h-9"
            aria-haspopup="dialog"
            onClick={onExport}
          >
            <DownloadIcon className="size-3.5" aria-hidden="true" />
            <span>{m.wallets.export.action}</span>
          </Button>
        )}
      </div>
    )
  }

  return (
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
          variant={filterCount > 0 ? 'secondary' : 'outline'}
          className="h-10 gap-1.5 px-3"
          aria-haspopup="dialog"
          onClick={() => setDrawerOpen(true)}
        >
          <SlidersHorizontalIcon className="size-4" aria-hidden="true" />
          <span>{m.history.filters}</span>
          {filterCount > 0 && (
            <Badge variant="outline" className="px-1.5 py-0 text-xs">
              {filterCount}
            </Badge>
          )}
        </Button>

        {onExport && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="touch-hit size-10 flex-none"
            aria-haspopup="dialog"
            aria-label={m.wallets.export.title}
            onClick={onExport}
          >
            <DownloadIcon className="size-4" aria-hidden="true" />
          </Button>
        )}
      </div>

      {hasAnyFilter && (
        <div className="flex flex-wrap items-center gap-1.5">
          {hasDateFilter && (
            <Button
              type="button"
              variant="secondary"
              size="xs"
              onClick={() => update({ from: undefined, to: undefined })}
            >
              <span>{dateLabel}</span>
              <XIcon className="size-3" aria-hidden="true" />
            </Button>
          )}
          {search.type && (
            <Button type="button" variant="secondary" size="xs" onClick={() => update({ type: undefined })}>
              <span>{m.entries[search.type]}</span>
              <XIcon className="size-3" aria-hidden="true" />
            </Button>
          )}
          {selectedTags.map((tag) => (
            <Button key={tag} type="button" variant="secondary" size="xs" onClick={() => toggleTag(tag)}>
              <span>{tag}</span>
              <XIcon className="size-3" aria-hidden="true" />
            </Button>
          ))}
          {sort === 'asc' && (
            <Button type="button" variant="secondary" size="xs" onClick={() => update({ sort: 'desc' })}>
              <span>{m.wallets.ledger.sortOldest}</span>
              <XIcon className="size-3" aria-hidden="true" />
            </Button>
          )}
          <Button type="button" variant="ghost" size="xs" onClick={resetAll} className="text-muted-foreground">
            {m.wallets.ledger.reset}
          </Button>
        </div>
      )}

      {drawerOpen && (
        <Drawer open onOpenChange={setDrawerOpen}>
          <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{m.history.filters}</DrawerTitle>
            <DrawerDescription className="sr-only">{m.history.filters}</DrawerDescription>
          </DrawerHeader>
          <div className="flex flex-col gap-4 overflow-y-auto px-4 pb-2">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-muted-foreground">{m.history.dateRange}</span>
              {dateRangeControls}
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-muted-foreground">{m.entries.kind}</span>
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                aria-label={m.entries.kind}
                value={typeValue}
                onValueChange={(next) => {
                  if (!next) return
                  update({ type: next === 'any' ? undefined : (next as WalletLedgerSearch['type']) })
                }}
                className="w-full"
              >
                <ToggleGroupItem value="any" className="flex-1">
                  {m.history.anyType}
                </ToggleGroupItem>
                <ToggleGroupItem value="income" className="flex-1">
                  {m.entries.income}
                </ToggleGroupItem>
                <ToggleGroupItem value="expense" className="flex-1">
                  {m.entries.expense}
                </ToggleGroupItem>
                <ToggleGroupItem value="transfer" className="flex-1">
                  {m.entries.transfer}
                </ToggleGroupItem>
              </ToggleGroup>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-muted-foreground">{m.entries.tags}</span>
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
                        size="sm"
                        aria-pressed={active}
                        onClick={() => toggleTag(tag)}
                      >
                        {tag}
                      </Button>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-muted-foreground">{m.wallets.ledger.date}</span>
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                value={sort}
                onValueChange={(next) => {
                  if (next === 'asc' || next === 'desc') update({ sort: next })
                }}
                className="w-full"
              >
                <ToggleGroupItem value="desc" className="flex-1">
                  {m.wallets.ledger.sortNewest}
                </ToggleGroupItem>
                <ToggleGroupItem value="asc" className="flex-1">
                  {m.wallets.ledger.sortOldest}
                </ToggleGroupItem>
              </ToggleGroup>
            </div>
          </div>

          <DrawerFooter className="flex-row gap-2">
            <Button type="button" variant="outline" className="flex-1" onClick={resetAll}>
              {m.history.clearAll}
            </Button>
            <Button type="button" className="flex-1" onClick={() => setDrawerOpen(false)}>
              {m.history.showResults(matchCount)}
            </Button>
          </DrawerFooter>
        </DrawerContent>
        </Drawer>
      )}
    </div>
  )
}
