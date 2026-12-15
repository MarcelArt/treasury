import { useId, useMemo, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { useTags } from '#/lib/db/hooks'
import { normalizeTag } from '#/lib/ledger/tags'
import { Icon } from '#/features/ui/Icon'

const MAX_SUGGESTIONS = 6

/**
 * Tags in use that match `query`: those that start with it first, then those
 * that contain it, each most used first. Tags already added are left out.
 */
export function suggestTags(
  tags: ReadonlyArray<{ tag: string; count: number }>,
  query: string,
  added: readonly string[],
): Array<{ tag: string; count: number }> {
  const q = normalizeTag(query) ?? ''
  const free = tags.filter((t) => !added.includes(t.tag))
  const prefix = free.filter((t) => t.tag.startsWith(q))
  const inner = q === '' ? [] : free.filter((t) => !t.tag.startsWith(q) && t.tag.includes(q))
  return [...prefix, ...inner].slice(0, MAX_SUGGESTIONS)
}

/** The tag with the matched part in bold. */
function highlight(tag: string, query: string): ReactNode {
  const q = normalizeTag(query) ?? ''
  const at = q === '' ? -1 : tag.indexOf(q)
  if (at === -1) return tag
  return (
    <>
      {tag.slice(0, at)}
      <mark className="bg-transparent font-bold text-inherit">{tag.slice(at, at + q.length)}</mark>
      {tag.slice(at + q.length)}
    </>
  )
}

/**
 * DESIGN.md "TagInput": the tags already added as ink chips (pressing one
 * removes it), then an inline combobox. Enter, comma or Tab turns the typed
 * text into a tag (`normalizeTag`; invalid or duplicate text is not added),
 * and so does leaving the field, so a typed tag is never lost on Save.
 * Backspace in the empty field removes the last tag. Suggestions come from
 * the tags already in use.
 */
export function TagInput({
  value,
  onChange,
  labelledBy,
}: {
  value: readonly string[]
  onChange: (tags: string[]) => void
  /** Id of the visible label ("Tags"). */
  labelledBy: string
}) {
  const { m } = useI18n()
  const inUse = useTags()
  const listId = useId()
  const [text, setText] = useState('')
  const [focused, setFocused] = useState(false)
  // Escape hides the list until the text changes.
  const [dismissed, setDismissed] = useState(false)
  const [active, setActive] = useState(-1)

  const suggestions = useMemo(() => suggestTags(inUse ?? [], text, value), [inUse, text, value])
  const expanded = focused && !dismissed && suggestions.length > 0
  const activeIndex = expanded && active < suggestions.length ? active : -1

  function changeText(next: string) {
    setText(next)
    setActive(-1)
    setDismissed(false)
  }

  /** Adds `raw` as a tag; false when it is not a valid tag. */
  function add(raw: string): boolean {
    const tag = normalizeTag(raw)
    if (tag === null) return false
    if (!value.includes(tag)) onChange([...value, tag])
    changeText('')
    return true
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        if (suggestions.length === 0) return
        event.preventDefault()
        setDismissed(false)
        const n = suggestions.length
        const down = event.key === 'ArrowDown'
        if (activeIndex === -1) setActive(down ? 0 : n - 1)
        else setActive((activeIndex + (down ? 1 : -1) + n) % n)
        return
      }
      case 'Enter':
        // Never submits the form from here.
        event.preventDefault()
        if (activeIndex >= 0) add(suggestions[activeIndex].tag)
        else add(text)
        return
      case ',':
        event.preventDefault()
        add(text)
        return
      case 'Tab':
        if (activeIndex >= 0) {
          event.preventDefault()
          add(suggestions[activeIndex].tag)
        } else if (text.trim() !== '' && add(text)) {
          event.preventDefault()
        }
        return
      case 'Backspace':
        if (text === '' && value.length > 0) onChange(value.slice(0, -1))
        return
      case 'Escape':
        if (expanded) {
          event.preventDefault()
          event.stopPropagation()
          setDismissed(true)
        }
        return
    }
  }

  return (
    <div className="relative flex min-w-0 flex-1 flex-wrap items-center gap-1.5 py-[5px]">
      {value.map((tag) => (
        <button
          key={tag}
          type="button"
          aria-label={m.entries.removeTag(tag)}
          onClick={() => onChange(value.filter((t) => t !== tag))}
          className="option-on relative inline-flex h-[34px] items-center gap-1 rounded-chip pr-2 pl-2.5 text-sm font-semibold whitespace-nowrap after:absolute after:-inset-x-[3px] after:-inset-y-[5px]"
        >
          {tag}
          <Icon name="x" size={14} strokeWidth={2.25} />
        </button>
      ))}
      <input
        role="combobox"
        aria-labelledby={labelledBy}
        aria-expanded={expanded}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
        value={text}
        onChange={(event) => {
          const next = event.target.value
          // A pasted "a, b, c" becomes tags up to the last comma.
          if (next.includes(',')) {
            const parts = next.split(',')
            const added = parts.slice(0, -1).map(normalizeTag).filter((t): t is string => t !== null && !value.includes(t))
            if (added.length > 0) onChange([...value, ...new Set(added)])
            changeText(parts[parts.length - 1])
          } else {
            changeText(next)
          }
        }}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false)
          if (text.trim() !== '') add(text)
        }}
        placeholder={m.entries.addTag}
        autoComplete="off"
        autoCapitalize="none"
        enterKeyHint="done"
        className="h-[34px] min-w-20 flex-1 bg-transparent text-[15px] font-semibold outline-none placeholder:font-medium placeholder:text-fg-muted"
      />
      <ul
        id={listId}
        role="listbox"
        aria-labelledby={labelledBy}
        hidden={!expanded}
        className="floating absolute inset-x-0 top-[calc(100%+4px)] z-30 rounded-tile p-1.5"
      >
        {suggestions.map((s, i) => (
          <li
            key={s.tag}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === activeIndex}
            // Keeps focus in the field, so choosing does not first add the typed text on blur.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => add(s.tag)}
            className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-[10px] px-3 text-[15px] font-medium ${
              i === activeIndex ? 'slot' : ''
            }`}
          >
            <span className="min-w-0 truncate">{highlight(s.tag, text)}</span>
            <span className="text-[13px] text-fg-muted">{m.entries.tagUses(s.count)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
