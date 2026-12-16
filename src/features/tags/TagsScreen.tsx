import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Link } from '@tanstack/react-router'
import { useI18n } from '#/lib/i18n/i18n'
import { useTags } from '#/lib/db/hooks'
import { normalizeTag } from '#/lib/ledger/tags'
import { SyncIndicator } from '#/features/sync/SyncIndicator'
import { Icon } from '#/features/ui/Icon'
import { DeleteTagDialog } from './DeleteTagDialog'
import { RenameTagDialog } from './RenameTagDialog'

const MENU_ITEM = 'flex min-h-11 w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-[15px] font-medium no-underline outline-none focus-visible:bg-[var(--slot)] hover:bg-[var(--slot)]'

/**
 * Settings › Tags: every tag in use with its entry count, most used first.
 * Each row's menu renames the tag (merging into an existing one, after a
 * confirmation), removes it from every entry, or opens History filtered to
 * it. Tags exist only on entries, so a tag left on none drops off the list.
 */
export function TagsScreen() {
  const { m } = useI18n()
  const tags = useTags()
  const [query, setQuery] = useState('')
  const [renaming, setRenaming] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<{ tag: string; count: number } | null>(null)
  const listHeadingId = useId()

  const shown = useMemo(() => {
    if (!tags) return []
    const needle = normalizeTag(query) ?? query.trim().toLowerCase()
    return needle === '' ? tags : tags.filter((t) => t.tag.includes(needle))
  }, [tags, query])

  return (
    <div className="md:max-w-[760px]">
      <header className="sticky top-0 z-20 bg-bg px-5 pt-[calc(4px+var(--sa-top))] pb-1 md:static md:px-6 md:pt-[calc(14px+var(--sa-top))]">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/settings"
            className="-ml-2.5 inline-flex min-h-11 items-center gap-1 px-2 text-[15px] font-semibold no-underline"
          >
            <Icon name="chevLeft" size={20} strokeWidth={2} />
            {m.nav.settings}
          </Link>
          <span className="md:hidden">
            <SyncIndicator />
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-[-0.01em] md:text-[26px]">{m.tags.title}</h1>
      </header>

      {tags && tags.length === 0 && (
        <div className="mx-6 mt-7 text-center">
          <div className="readout rounded-plate px-[18px] py-[22px]">
            <p className="text-[15px]">{m.tags.emptyTitle}</p>
          </div>
          <p className="mx-auto mt-[18px] max-w-[34ch] text-[15px] leading-[1.45] text-fg-muted">{m.tags.emptyBody}</p>
        </div>
      )}

      {tags && tags.length > 0 && (
        <>
          <div className="mx-4 mt-1 md:mx-6">
            <label className="slot flex h-11 items-center gap-1.5 rounded-xl px-2.5 text-fg-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus md:max-w-[480px]">
              <Icon name="search" size={19} />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={m.tags.filter}
                aria-label={m.tags.filter}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className="min-w-0 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-fg-muted"
              />
            </label>
          </div>

          <section aria-labelledby={listHeadingId} className="mt-[18px]">
            <h2 id={listHeadingId} className="mx-5 mb-1.5 text-sm font-semibold text-fg-muted md:mx-6">
              {m.tags.tagCount(shown.length)}
            </h2>
            {shown.length > 0 ? (
              <ul aria-labelledby={listHeadingId} className="plate mx-4 rounded-plate md:mx-6">
                {shown.map((t, i) => (
                  <li key={t.tag} className="relative flex min-h-14 items-center gap-3 py-1.5 pr-2 pl-4">
                    {i > 0 && <span aria-hidden="true" className="absolute top-0 right-0 left-4 h-px bg-border" />}
                    <span className="min-w-0 flex-1">
                      <span className="key inline-flex h-[30px] max-w-full items-center rounded-chip px-2.5 text-sm font-semibold">
                        <span className="truncate">{t.tag}</span>
                      </span>
                    </span>
                    <span className="flex-none text-sm text-fg-muted">{m.tags.entryCount(t.count)}</span>
                    <TagMenu
                      tag={t.tag}
                      onRename={() => setRenaming(t.tag)}
                      onDelete={() => setDeleting({ tag: t.tag, count: t.count })}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mx-5 mt-2 text-[15px] text-fg-muted md:mx-6">{m.tags.noMatch}</p>
            )}
          </section>
        </>
      )}

      {renaming !== null && tags && (
        <RenameTagDialog from={renaming} tags={tags} onClose={() => setRenaming(null)} />
      )}
      {deleting !== null && (
        <DeleteTagDialog tag={deleting.tag} count={deleting.count} onClose={() => setDeleting(null)} />
      )}
    </div>
  )
}

/**
 * A row's "⋯" menu button (`aria-haspopup="menu"`). The menu takes focus on
 * open; arrow keys, Home and End move through it, Escape closes it and
 * returns focus to the button, and so does a click outside it.
 */
function TagMenu({ tag, onRename, onDelete }: { tag: string; onRename: () => void; onDelete: () => void }) {
  const { m } = useI18n()
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node
      if (!menu.current?.contains(target) && !button.current?.contains(target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  /** Closes the menu with focus back on its button, so a dialog opened next returns focus there. */
  function choose(action?: () => void) {
    button.current?.focus()
    setOpen(false)
    action?.()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    const at = items.indexOf(document.activeElement as HTMLElement)
    const move = (to: number) => {
      event.preventDefault()
      items[(to + items.length) % items.length]?.focus()
    }
    switch (event.key) {
      case 'ArrowDown':
        return move(at + 1)
      case 'ArrowUp':
        return move(at - 1)
      case 'Home':
        return move(0)
      case 'End':
        return move(items.length - 1)
      case 'Escape':
        event.preventDefault()
        event.stopPropagation()
        return choose()
      case 'Tab':
        setOpen(false)
        return
    }
  }

  return (
    <div className="relative flex-none">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={m.tags.actions(tag)}
        onClick={() => setOpen((o) => !o)}
        className="grid size-11 place-items-center rounded-full text-fg-muted hover:text-fg"
      >
        <Icon name="more" />
      </button>
      {open && (
        <div
          ref={menu}
          id={menuId}
          role="menu"
          aria-label={tag}
          onKeyDown={onKeyDown}
          className="floating absolute top-[calc(100%+2px)] right-0 z-30 w-[220px] rounded-tile p-1.5"
        >
          <button type="button" role="menuitem" tabIndex={-1} className={MENU_ITEM} onClick={() => choose(onRename)}>
            <Icon name="settings" size={18} />
            {m.tags.rename}
          </button>
          <Link
            to="/history"
            search={{ tags: [tag] }}
            role="menuitem"
            tabIndex={-1}
            className={`${MENU_ITEM} text-fg`}
          >
            <Icon name="history" size={18} />
            {m.tags.viewEntries}
          </Link>
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            className={`${MENU_ITEM} text-expense`}
            onClick={() => choose(onDelete)}
          >
            <Icon name="trash" size={18} />
            {m.common.delete}
          </button>
        </div>
      )}
    </div>
  )
}
