import { ArrowDownLeftIcon, ArrowLeftRightIcon, ArrowUpRightIcon, ScaleIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import type { EntryKind } from '#/lib/ledger/types'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'

/** What the add overlay records: one entry, a transfer pair, or a balance adjustment. */
export type EntryFormKind = EntryKind | 'transfer' | 'adjustment'

/** Money out, money in, between wallets, and weighed against the real balance. */
const KINDS = [
  { kind: 'expense', Icon: ArrowUpRightIcon },
  { kind: 'income', Icon: ArrowDownLeftIcon },
  { kind: 'transfer', Icon: ArrowLeftRightIcon },
  { kind: 'adjustment', Icon: ScaleIcon },
] as const

/**
 * Expense / Income / Transfer / Adjust segmented control when adding an entry,
 * or Expense / Income when editing a saved non-transfer entry. The icon sits
 * above its label, so four segments fit a phone-width row in both languages.
 */
export function KindSwitch(
  props:
    | { value: EntryFormKind; onChange: (kind: EntryFormKind) => void; allowTransfer?: true }
    | { value: EntryKind; onChange: (kind: EntryKind) => void; allowTransfer: false },
) {
  const { m } = useI18n()
  const kinds = props.allowTransfer === false ? KINDS.slice(0, 2) : KINDS

  return (
    <ToggleGroup
      type="single"
      variant="outline"
      spacing={0}
      value={props.value}
      onValueChange={(next) => {
        if (next === 'expense' || next === 'income') props.onChange(next)
        else if (props.allowTransfer !== false && (next === 'transfer' || next === 'adjustment')) props.onChange(next)
      }}
      aria-label={m.entries.kind}
      className="w-full"
    >
      {kinds.map(({ kind, Icon }) => (
        <ToggleGroupItem
          key={kind}
          value={kind}
          className="h-14 flex-1 flex-col gap-1 px-0.5 text-[13px] leading-none max-[350px]:text-[12px] max-[350px]:tracking-[-0.04em]"
        >
          <Icon className="size-5" strokeWidth={1.9} aria-hidden="true" />
          {m.entries[kind]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
