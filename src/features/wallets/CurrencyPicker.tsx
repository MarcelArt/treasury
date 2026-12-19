import { useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { AlertCircleIcon, CheckIcon, ChevronsUpDownIcon, SearchIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { cn } from '#/lib/utils'
import { Button } from '#/components/ui/button'
import { Field } from '#/components/ui/field'
import { InputGroup, InputGroupAddon, InputGroupInput } from '#/components/ui/input-group'
import { Popover, PopoverContent, PopoverTrigger } from '#/components/ui/popover'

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

/**
 * Compact shadcn CurrencyPicker with its "Currency" label. Shows the code and
 * localized name and opens a searchable Popover with Common (pinned) and All
 * currencies groups. When `locked` is true, displays a dashed explanation box
 * and prevents changing the currency.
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
  const [query, setQuery] = useState('')
  const labelId = useId()
  const valueId = useId()
  const commonId = useId()
  const allId = useId()
  const listRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const names = useMemo(() => new Intl.DisplayNames([intlLocale], { type: 'currency' }), [intlLocale])
  const currentName = names.of(value) ?? value

  const options = useMemo<CurrencyOption[]>(
    () =>
      currencyCodes().map((code) => {
        const name = names.of(code) ?? code
        return { code, name, key: foldForSearch(`${code} ${name}`) }
      }),
    [names],
  )

  if (locked) {
    return (
      <Field aria-labelledby={labelId}>
        <span id={labelId} data-slot="field-label" className="text-[14px] font-medium text-foreground">
          {m.wallets.currency}
        </span>
        <div className="flex items-start gap-2.5 rounded-md border border-dashed border-border bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground">
          <AlertCircleIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            <b className="block text-[14px] font-semibold text-foreground">
              {value} {currentName}
            </b>
            <span className="mt-0.5 block">{`${m.wallets.currencyLocked}. ${m.wallets.currencyLockedWhy}`}</span>
          </span>
        </div>
      </Field>
    )
  }

  const folded = foldForSearch(query.trim())
  const matches = (o: CurrencyOption) => folded === '' || o.key.includes(folded)
  const common = PINNED_CURRENCIES.flatMap((code) => options.filter((o) => o.code === code && matches(o)))
  const rest = options.filter((o) => !PINNED.has(o.code) && matches(o))
  const shown = [...common, ...rest]
  const tabStop = shown.find((o) => o.code === value)?.code ?? shown[0]?.code

  function pick(code: string) {
    setOpen(false)
    setQuery('')
    onChange(code)
  }

  function optionButtons(): HTMLElement[] {
    return [...(listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]
  }

  function onSearchKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      optionButtons()[0]?.focus()
    } else if (event.key === 'Enter' && shown.length > 0) {
      event.preventDefault()
      pick(shown[0].code)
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

  const renderGroup = (id: string, title: string, items: CurrencyOption[]) =>
    items.length > 0 && (
      <div className="mt-2 first:mt-0">
        <div id={id} className="px-2 py-1 text-xs font-medium text-muted-foreground">
          {title}
        </div>
        <div role="listbox" aria-labelledby={id} className="flex flex-col gap-0.5">
          {items.map((o) => (
            <button
              key={o.code}
              type="button"
              role="option"
              aria-selected={o.code === value}
              aria-label={`${o.name} (${o.code})`}
              tabIndex={o.code === tabStop ? 0 : -1}
              onClick={() => pick(o.code)}
              className={cn(
                'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[14px] transition-colors outline-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground',
                o.code === value && 'bg-accent/60 font-medium',
              )}
            >
              <span className="w-10 flex-none font-semibold tracking-[0.02em]">{o.code}</span>
              <span className="min-w-0 flex-1 truncate">{o.name}</span>
              {o.code === value && <CheckIcon className="size-3.5 shrink-0 text-foreground" aria-hidden="true" />}
            </button>
          ))}
        </div>
      </div>
    )

  return (
    <Field>
      <span id={labelId} data-slot="field-label" className="text-[14px] font-medium text-foreground">
        {m.wallets.currency}
      </span>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setQuery('')
        }}
      >
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            aria-labelledby={`${labelId} ${valueId}`}
            className="h-10 w-full justify-between px-2.5 font-normal md:h-9"
          >
            <span id={valueId} className="flex min-w-0 flex-1 items-center gap-2">
              <span className="font-semibold tracking-[0.02em]">{value}</span>
              <span className="truncate text-muted-foreground">{currentName}</span>
            </span>
            <ChevronsUpDownIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          aria-label={m.wallets.currency}
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            searchRef.current?.focus()
          }}
          className="pointer-events-auto w-[var(--radix-popover-trigger-width)] min-w-64 p-2"
        >
          <InputGroup className="h-9">
            <InputGroupAddon align="inline-start">
              <SearchIcon className="size-3.5" aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onSearchKeyDown}
              placeholder={m.wallets.searchCurrencies}
              aria-label={m.wallets.searchCurrencies}
              autoComplete="off"
              spellCheck={false}
              className="text-[14px]"
            />
          </InputGroup>
          <div ref={listRef} onKeyDown={onListKeyDown} className="mt-2 max-h-60 overflow-y-auto pr-0.5">
            {renderGroup(commonId, m.wallets.commonCurrencies, common)}
            {renderGroup(allId, m.wallets.allCurrencies, rest)}
            {shown.length === 0 && (
              <p className="px-2 py-3 text-center text-xs text-muted-foreground">{m.wallets.noCurrencyMatch}</p>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </Field>
  )
}
