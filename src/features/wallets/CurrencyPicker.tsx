import { useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { Icon } from '#/features/ui/Icon'
import { Sheet } from '#/features/ui/Sheet'

/** Shown first, in this order, under "Common". */
export const PINNED_CURRENCIES = ['IDR', 'USD', 'SGD', 'EUR', 'MYR', 'JPY'] as const

const PINNED: ReadonlySet<string> = new Set(PINNED_CURRENCIES)

let codes: readonly string[] | undefined

/** Every ISO 4217 code this browser knows, sorted, with the pinned ones always present. */
function currencyCodes(): readonly string[] {
  codes ??= [...new Set([...Intl.supportedValuesOf('currency'), ...PINNED_CURRENCIES])].sort()
  return codes
}

/** Lowercase without accents: "São Tomé" → "sao tome". */
export function foldForSearch(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

interface CurrencyOption {
  code: string
  name: string
  /** Code and name, folded, for matching. */
  key: string
}

const FIELD_LABEL = 'mx-0.5 mb-1.5 block text-[13px] font-medium text-fg-muted'
const CODE = 'w-12 flex-none text-sm font-bold tracking-[0.02em]'

/**
 * DESIGN.md "CurrencyPicker", with its "Currency" label. The field shows the
 * code and the localized name and opens a sheet with a search and two
 * groups: Common (pinned) and All currencies. `locked` replaces the field
 * with a dashed box that explains why the currency can't change.
 */
export function CurrencyPicker({
  value,
  onChange,
  locked = false,
}: {
  value: string
  onChange: (code: string) => void
  locked?: boolean
}) {
  const { m, intlLocale } = useI18n()
  const [open, setOpen] = useState(false)
  const labelId = useId()
  const valueId = useId()
  const names = useMemo(() => new Intl.DisplayNames([intlLocale], { type: 'currency' }), [intlLocale])
  const name = names.of(value) ?? value

  if (locked) {
    return (
      <div role="group" aria-labelledby={labelId}>
        <span id={labelId} className={FIELD_LABEL}>
          {m.wallets.currency}
        </span>
        <div className="flex items-start gap-2.5 rounded-tile border-[1.5px] border-dashed border-border px-3.5 py-3 text-sm text-fg-muted">
          <Icon name="alert" size={18} strokeWidth={2} className="mt-px" />
          <span className="min-w-0">
            <b className="block font-semibold text-fg">
              {value} {name}
            </b>
            <span className="block">{`${m.wallets.currencyLocked}. ${m.wallets.currencyLockedWhy}`}</span>
          </span>
        </div>
      </div>
    )
  }

  return (
    <div>
      <span id={labelId} className={FIELD_LABEL}>
        {m.wallets.currency}
      </span>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-labelledby={`${labelId} ${valueId}`}
        onClick={() => setOpen(true)}
        className="slot flex min-h-12 w-full items-center gap-2 rounded-tile px-3.5 text-left"
      >
        <span id={valueId} className="flex min-w-0 flex-1 items-center gap-2">
          <span className={CODE}>{value}</span>
          <span className="truncate text-[15px] font-semibold">{name}</span>
        </span>
        <Icon name="chevDown" size={18} className="text-fg-muted" />
      </button>
      {open && (
        <CurrencySheet
          value={value}
          names={names}
          onPick={(code) => {
            setOpen(false)
            onChange(code)
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  )
}

function CurrencySheet({
  value,
  names,
  onPick,
  onClose,
}: {
  value: string
  names: Intl.DisplayNames
  onPick: (code: string) => void
  onClose: () => void
}) {
  const { m } = useI18n()
  const [query, setQuery] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const commonId = useId()
  const allId = useId()

  const options = useMemo<CurrencyOption[]>(
    () =>
      currencyCodes().map((code) => {
        const name = names.of(code) ?? code
        return { code, name, key: foldForSearch(`${code} ${name}`) }
      }),
    [names],
  )

  const folded = foldForSearch(query.trim())
  const matches = (o: CurrencyOption) => folded === '' || o.key.includes(folded)
  const common = PINNED_CURRENCIES.flatMap((code) => options.filter((o) => o.code === code && matches(o)))
  const rest = options.filter((o) => !PINNED.has(o.code) && matches(o))
  const shown = [...common, ...rest]
  // One tab stop in the list: the current currency, else the first match.
  const tabStop = shown.find((o) => o.code === value)?.code ?? shown[0]?.code

  function optionButtons(): HTMLElement[] {
    return [...(list.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]
  }

  function onSearchKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      optionButtons()[0]?.focus()
    } else if (event.key === 'Enter' && shown.length > 0) {
      event.preventDefault()
      onPick(shown[0].code)
    }
  }

  function onListKeyDown(event: KeyboardEvent) {
    const items = optionButtons()
    const index = items.indexOf(document.activeElement as HTMLElement)
    const target = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: items.length - 1 }[event.key]
    if (target === undefined || index === -1) return
    event.preventDefault()
    items[Math.max(0, Math.min(items.length - 1, target))]?.focus()
  }

  const group = (id: string, title: string, items: CurrencyOption[]) =>
    items.length > 0 && (
      <div className="mt-3">
        <h3 id={id} className="mx-0.5 mb-1.5 text-[13px] font-semibold text-fg-muted">
          {title}
        </h3>
        <div role="listbox" aria-labelledby={id} className="plate overflow-hidden rounded-plate">
          {items.map((o) => (
            <button
              key={o.code}
              type="button"
              role="option"
              aria-selected={o.code === value}
              aria-label={`${o.name} (${o.code})`}
              tabIndex={o.code === tabStop ? 0 : -1}
              onClick={() => onPick(o.code)}
              className="relative flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-4 not-first:before:h-px not-first:before:bg-border"
            >
              <span className={CODE}>{o.code}</span>
              <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{o.name}</span>
              {o.code === value && <Icon name="check" size={18} strokeWidth={2.25} />}
            </button>
          ))}
        </div>
      </div>
    )

  return (
    <Sheet title={m.wallets.currency} back={m.common.back} onClose={onClose}>
      <label className="slot mt-1.5 flex h-11 items-center gap-1.5 rounded-xl px-2.5 text-fg-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
        <Icon name="search" size={19} />
        <input
          type="search"
          data-autofocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onSearchKeyDown}
          placeholder={m.wallets.searchCurrencies}
          aria-label={m.wallets.searchCurrencies}
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-fg-muted"
        />
      </label>
      <div ref={list} onKeyDown={onListKeyDown}>
        {group(commonId, m.wallets.commonCurrencies, common)}
        {group(allId, m.wallets.allCurrencies, rest)}
        {shown.length === 0 && <p className="mx-0.5 mt-4 text-[15px] text-fg-muted">{m.wallets.noCurrencyMatch}</p>}
      </div>
    </Sheet>
  )
}
