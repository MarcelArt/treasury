import { useRef } from 'react'
import type { KeyboardEvent } from 'react'

export interface SlideOption<T extends string> {
  value: T
  label: string
  /** The label's language, when it differs from the page's (language names). */
  lang?: string
}

/**
 * The Braun slide switch (DESIGN.md "SlideSwitch"): a recessed slot with a
 * raised thumb under the chosen option. A radio group: arrow keys, Home and
 * End move the choice, and only the chosen option is in the tab order.
 */
export function SlideSwitch<T extends string>({
  options,
  value,
  onChange,
  labelledBy,
  className = '',
}: {
  options: readonly SlideOption<T>[]
  value: T
  onChange: (value: T) => void
  /** Id of the visible heading that names the group. */
  labelledBy: string
  className?: string
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const n = options.length
  const index = Math.max(0, options.findIndex((o) => o.value === value))

  function choose(i: number) {
    const next = (i + n) % n
    onChange(options[next].value)
    buttons.current[next]?.focus()
  }

  function onKeyDown(event: KeyboardEvent) {
    const target = {
      ArrowRight: index + 1,
      ArrowDown: index + 1,
      ArrowLeft: index - 1,
      ArrowUp: index - 1,
      Home: 0,
      End: n - 1,
    }[event.key]
    if (target === undefined) return
    event.preventDefault()
    choose(target)
  }

  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      onKeyDown={onKeyDown}
      className={`slot relative grid h-11 flex-none rounded-[14px] ${className}`}
      style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className={`slide-thumb absolute inset-y-1 left-1 rounded-[10px] ${n >= 4 ? 'before:hidden after:hidden' : ''}`}
        style={{ width: `calc((100% - 8px) / ${n})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map((option, i) => (
        <button
          key={option.value}
          ref={(el) => {
            buttons.current[i] = el
          }}
          type="button"
          role="radio"
          aria-checked={i === index}
          tabIndex={i === index ? 0 : -1}
          lang={option.lang}
          onClick={() => onChange(option.value)}
          className={`relative z-10 px-1 whitespace-nowrap text-center font-semibold text-fg-muted aria-checked:text-fg ${n >= 4 ? 'text-[13px]' : 'text-sm'}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
