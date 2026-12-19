import { useMemo } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import type { Wallet } from '#/lib/ledger/types'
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
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { cleanFilters, dateRangePresets, matchingDatePreset } from './history-filters'
import type { DatePresetKey, HistoryFilters, HistoryTypeFilter } from './history-filters'

/**
 * Mobile bottom filter `Drawer` for History: wallet (including archived wallets),
 * entry type (Any / Expense / Income / Transfer), multi-tag intersection, and
 * local date range with presets.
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
    <Drawer
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{m.history.filters}</DrawerTitle>
          <DrawerDescription className="sr-only">{m.history.filters}</DrawerDescription>
        </DrawerHeader>

        <div className="flex flex-col gap-4 overflow-y-auto px-4 pb-2">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-muted-foreground">{m.entries.wallet}</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant={filters.wallet === undefined ? 'secondary' : 'outline'}
                size="sm"
                aria-pressed={filters.wallet === undefined}
                onClick={() => update({ wallet: undefined })}
              >
                {m.history.allWallets}
              </Button>
              {orderedWallets.map((w) => {
                const active = filters.wallet === w.id
                return (
                  <Button
                    key={w.id}
                    type="button"
                    variant={active ? 'secondary' : 'outline'}
                    size="sm"
                    aria-pressed={active}
                    onClick={() => update({ wallet: active ? undefined : w.id })}
                  >
                    {w.archived ? `${w.name} (${m.history.archived})` : w.name}
                  </Button>
                )
              })}
            </div>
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
                update({ type: next === 'any' ? undefined : (next as HistoryTypeFilter) })
              }}
              className="w-full"
            >
              <ToggleGroupItem value="any" className="flex-1">
                {m.history.anyType}
              </ToggleGroupItem>
              <ToggleGroupItem value="expense" className="flex-1">
                {m.entries.expense}
              </ToggleGroupItem>
              <ToggleGroupItem value="income" className="flex-1">
                {m.entries.income}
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
              <div className="flex flex-wrap items-center gap-1.5">
                {allTags.map((tag) => {
                  const active = (filters.tags ?? []).includes(tag)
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
            <span className="text-xs font-semibold text-muted-foreground">{m.history.dateRange}</span>
            <div className="flex flex-wrap items-center gap-1.5">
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
                  onChange={(e) => update({ from: e.target.value || undefined })}
                  className="h-9 text-xs"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-muted-foreground">{m.history.toDate}</span>
                <Input
                  type="date"
                  aria-label={m.history.toDate}
                  value={filters.to ?? ''}
                  min={filters.from}
                  onChange={(e) => update({ to: e.target.value || undefined })}
                  className="h-9 text-xs"
                />
              </label>
            </div>
          </div>
        </div>

        <DrawerFooter className="flex-row gap-2">
          <Button type="button" variant="outline" className="flex-1" onClick={onClearAll}>
            {m.history.clearAll}
          </Button>
          <Button type="button" className="flex-1" onClick={onClose}>
            {m.history.showResults(matchCount)}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
