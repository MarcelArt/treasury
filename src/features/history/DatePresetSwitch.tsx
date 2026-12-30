import { useI18n } from '#/lib/i18n/i18n'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import type { DatePresetKey } from './history-filters'

const PRESETS = ['thisMonth', 'lastMonth', 'last30Days'] as const satisfies readonly DatePresetKey[]

/**
 * This month / Last month / Last 30 days as one segmented control, with the
 * selected one filled with the text ink like the kind switch in Add entry.
 * `onChange` gets `null` when the selected one is pressed again.
 */
export function DatePresetSwitch({
  value,
  onChange,
}: {
  value: DatePresetKey | null
  onChange: (key: DatePresetKey | null) => void
}) {
  const { m } = useI18n()
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      aria-label={m.history.dateRange}
      value={value ?? ''}
      onValueChange={(next) => onChange(PRESETS.find((key) => key === next) ?? null)}
      className="w-full"
    >
      {PRESETS.map((key) => (
        // Sized by its label: "30 hari terakhir" is twice as long as "Bulan ini".
        <ToggleGroupItem key={key} value={key} className="touch-hit flex-auto">
          {m.history[key]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
