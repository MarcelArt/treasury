import { useEffect, useMemo, useRef, useState } from 'react'
import { useAllEntries, useTags, useWallets } from '#/lib/db/hooks'
import { useI18n } from '#/lib/i18n/i18n'
import { useServices } from '#/lib/services'
import { EditEntryScreen } from '#/features/entries/EditEntryScreen'
import { EntryList } from '#/features/entries/EntryList'
import { localDayKey } from '#/features/entries/occurred-at'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { useIsTablet } from '#/features/shell/use-is-tablet'
import { Icon } from '#/features/ui/Icon'
import { ActiveFilterChips } from './ActiveFilterChips'
import { FilterSheet } from './FilterSheet'
import { cleanFilters, countSheetFilters, filterEntries, hasActiveFilters } from './history-filters'
import type { HistoryFilters } from './history-filters'

export const HISTORY_PAGE_SIZE = 100
export const SEARCH_DEBOUNCE_MS = 250

/**
 * /history: lists every non-deleted entry newest first, grouped by local day,
 * with URL-backed filters (wallet, type, tags, local date range, text search).
 * Long lists grow by 100 rows at a time via "Show more". On tablets (768px+),
 * selecting a row opens the editor in a 384px right pane instead of navigating.
 */
export function HistoryScreen({
  filters,
  onFiltersChange,
}: {
  filters: HistoryFilters
  onFiltersChange: (next: HistoryFilters, opts?: { replace?: boolean }) => void
}) {
  const { m } = useI18n()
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

  function applyFilters(next: HistoryFilters, opts?: { replace?: boolean }) {
    onFiltersChange(cleanFilters(next), opts)
  }

  function clearAll() {
    clearTimeout(debounceTimer.current)
    setQuery('')
    applyFilters({ entry: filters.entry })
  }

  // Changing any filter resets pagination back to 100; selecting an entry on tablet does not.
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
  const badgeCount = countSheetFilters(filters)
  const filteredEmpty = hasActiveFilters(filters)
  const detailOpen = isTablet && Boolean(filters.entry)

  return (
    <div className={detailOpen ? 'md:-mb-8 md:grid md:min-h-dvh md:grid-cols-[minmax(0,1fr)_384px]' : undefined}>
      <div className="min-w-0 md:max-w-[760px] md:pb-8">
        <ScreenHeader title={m.nav.history} />

        <div className="mx-4 mt-0.5 flex gap-2 md:mx-6 md:mt-1">
          <label className="slot flex h-11 min-w-0 flex-1 items-center gap-1.5 rounded-xl px-2.5 text-fg-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
            <Icon name="search" size={19} />
            <input
              type="search"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder={m.history.searchPlaceholder}
              aria-label={m.history.searchPlaceholder}
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-fg-muted"
            />
          </label>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setSheetOpen(true)}
            className="key flex h-11 flex-none items-center gap-[5px] rounded-xl pr-2 pl-2.5 text-sm font-semibold"
          >
            <Icon name="filter" size={18} />
            <span>{m.history.filters}</span>
            {badgeCount > 0 && (
              <b className="grid h-[22px] min-w-[22px] place-items-center rounded-[11px] bg-fg px-1.5 text-xs font-bold text-bg">
                {badgeCount}
              </b>
            )}
          </button>
        </div>

        <ActiveFilterChips
          filters={filters}
          wallets={wallets ?? []}
          today={today}
          onChange={(next) => applyFilters(next)}
          onClearAll={clearAll}
        />

        {entries && wallets && (
          <>
            {filtered.length > 0 ? (
              <>
                <p className="mx-5 mt-2.5 text-[13px] font-medium text-fg-muted md:mx-6">
                  {m.history.entryCount(filtered.length)}
                </p>
                <EntryList
                  entries={shown}
                  wallets={wallets}
                  showWallet
                  selectedId={isTablet ? filters.entry : undefined}
                  onSelect={isTablet ? (id) => applyFilters({ ...filters, entry: id }) : undefined}
                />
                {filtered.length > shown.length && (
                  <div className="px-5 pt-3.5 text-center md:px-6">
                    <button
                      type="button"
                      onClick={() => setLimit((n) => n + HISTORY_PAGE_SIZE)}
                      className="key inline-flex min-h-12 items-center justify-center rounded-[24px] px-[18px] text-[15px] font-semibold"
                    >
                      {m.history.showMore}
                    </button>
                    <p className="mt-1.5 text-[13px] text-fg-muted">
                      {m.history.showingOf(shown.length, filtered.length)}
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="mx-6 mt-5 text-center">
                <div className="readout rounded-plate px-[18px] py-[22px]">
                  <p className="text-[15px]">{filteredEmpty ? m.history.noMatch : m.history.noEntries}</p>
                </div>
                {filteredEmpty && (
                  <button
                    type="button"
                    onClick={clearAll}
                    className="key mt-[18px] inline-flex min-h-12 items-center justify-center rounded-[24px] px-[18px] text-[15px] font-semibold"
                  >
                    {m.history.clearAll}
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {detailOpen && filters.entry && (
        <aside
          aria-label={m.entries.editTitle}
          className="min-w-0 border-l border-border bg-panel shadow-[inset_1px_0_0_var(--key-shine)]"
        >
          <EditEntryScreen
            key={filters.entry}
            id={filters.entry}
            amountMode="field"
            onDone={() => applyFilters({ ...filters, entry: undefined }, { replace: true })}
          />
        </aside>
      )}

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
