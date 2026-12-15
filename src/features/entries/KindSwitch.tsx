import { useId } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import type { EntryKind } from '#/lib/ledger/types'
import { SlideSwitch } from '#/features/ui/SlideSwitch'

export type EntryFormKind = EntryKind | 'transfer'

/**
 * Expense / Income / Transfer segmented control on the Add screen, or
 * Expense / Income when editing a saved non-transfer entry.
 */
export function KindSwitch(
  props:
    | { value: EntryFormKind; onChange: (kind: EntryFormKind) => void; allowTransfer?: true }
    | { value: EntryKind; onChange: (kind: EntryKind) => void; allowTransfer: false },
) {
  const { m } = useI18n()
  const labelId = useId()

  return (
    <>
      <span id={labelId} className="sr-only">
        {m.entries.kind}
      </span>
      {props.allowTransfer === false ? (
        <SlideSwitch
          labelledBy={labelId}
          value={props.value}
          onChange={props.onChange}
          options={[
            { value: 'expense', label: m.entries.expense },
            { value: 'income', label: m.entries.income },
          ]}
        />
      ) : (
        <SlideSwitch
          labelledBy={labelId}
          value={props.value}
          onChange={props.onChange}
          options={[
            { value: 'expense', label: m.entries.expense },
            { value: 'income', label: m.entries.income },
            { value: 'transfer', label: m.entries.transfer },
          ]}
        />
      )}
    </>
  )
}
