import { useI18n } from '#/lib/i18n/i18n'
import type { EntryKind } from '#/lib/ledger/types'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'

/** What the add overlay records: one entry, a transfer pair, or a balance adjustment. */
export type EntryFormKind = EntryKind | 'transfer' | 'adjustment'

/** Four segments share a phone-width row, so they pad tighter than the default. */
const ADD_ITEM = 'h-10 min-w-0 flex-1 px-1 text-[13px] md:h-9 md:px-3 md:text-[14px]'

/**
 * Expense / Income / Transfer / Adjust segmented control when adding an entry,
 * or Expense / Income when editing a saved non-transfer entry.
 */
export function KindSwitch(
  props:
    | { value: EntryFormKind; onChange: (kind: EntryFormKind) => void; allowTransfer?: true }
    | { value: EntryKind; onChange: (kind: EntryKind) => void; allowTransfer: false },
) {
  const { m } = useI18n()

  if (props.allowTransfer === false) {
    return (
      <ToggleGroup
        type="single"
        variant="outline"
        spacing={0}
        value={props.value}
        onValueChange={(next) => {
          if (next === 'expense' || next === 'income') props.onChange(next)
        }}
        aria-label={m.entries.kind}
        className="w-full"
      >
        <ToggleGroupItem value="expense" className="h-10 flex-1 md:h-9">
          {m.entries.expense}
        </ToggleGroupItem>
        <ToggleGroupItem value="income" className="h-10 flex-1 md:h-9">
          {m.entries.income}
        </ToggleGroupItem>
      </ToggleGroup>
    )
  }

  return (
    <ToggleGroup
      type="single"
      variant="outline"
      spacing={0}
      value={props.value}
      onValueChange={(next) => {
        if (next === 'expense' || next === 'income' || next === 'transfer' || next === 'adjustment') props.onChange(next)
      }}
      aria-label={m.entries.kind}
      className="w-full"
    >
      <ToggleGroupItem value="expense" className={ADD_ITEM}>
        {m.entries.expense}
      </ToggleGroupItem>
      <ToggleGroupItem value="income" className={ADD_ITEM}>
        {m.entries.income}
      </ToggleGroupItem>
      <ToggleGroupItem value="transfer" className={ADD_ITEM}>
        {m.entries.transfer}
      </ToggleGroupItem>
      <ToggleGroupItem value="adjustment" className={ADD_ITEM}>
        {m.entries.adjustment}
      </ToggleGroupItem>
    </ToggleGroup>
  )
}
