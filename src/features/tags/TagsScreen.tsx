import { useId, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeftIcon, HistoryIcon, MoreHorizontalIcon, PencilIcon, SearchIcon, Trash2Icon, XIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { useTags } from '#/lib/db/hooks'
import { normalizeTag } from '#/lib/ledger/tags'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '#/components/ui/input-group'
import { DeleteTagDialog } from './DeleteTagDialog'
import { RenameTagDialog } from './RenameTagDialog'

/**
 * Settings › Tags: every tag in use with its entry count, most used first.
 * Each row's DropdownMenu renames (or merges) the tag, removes it from every
 * entry, or opens History filtered to it.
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
    <div className="flex min-w-0 flex-col">
      <ScreenHeader
        title={m.tags.title}
        leading={
          <Button asChild variant="ghost" size="sm" className="-ml-1.5 gap-1 px-2 text-muted-foreground hover:text-foreground">
            <Link to="/settings" className="no-underline">
              <ChevronLeftIcon className="size-4" aria-hidden="true" />
              <span>{m.nav.settings}</span>
            </Link>
          </Button>
        }
      />

      <div className="flex w-full max-w-3xl flex-col gap-3 p-3 md:p-4">
        {tags && tags.length === 0 && (
          <Card className="items-center gap-2 p-6 text-center">
            <p className="text-sm font-medium text-foreground">{m.tags.emptyTitle}</p>
            <p className="max-w-[38ch] text-xs leading-relaxed text-muted-foreground">{m.tags.emptyBody}</p>
          </Card>
        )}

        {tags && tags.length > 0 && (
          <>
            <InputGroup className="h-10 max-w-sm md:h-9">
              <InputGroupAddon align="inline-start">
                <SearchIcon className="size-3.5" aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={m.tags.filter}
                aria-label={m.tags.filter}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
              />
              {query !== '' && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton size="icon-xs" aria-label={m.history.clearAll} onClick={() => setQuery('')}>
                    <XIcon className="size-3" aria-hidden="true" />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>

            <section aria-labelledby={listHeadingId} className="flex flex-col gap-2">
              <h2 id={listHeadingId} className="text-xs font-semibold text-muted-foreground">
                {m.tags.tagCount(shown.length)}
              </h2>

              {shown.length > 0 ? (
                <Card className="gap-0 overflow-hidden py-0">
                  <ul aria-labelledby={listHeadingId} className="divide-y divide-border">
                    {shown.map((t) => (
                      <li key={t.tag} className="flex min-h-11 items-center gap-3 px-3 py-1.5 transition-colors hover:bg-muted/40">
                        <span className="min-w-0 flex-1">
                          <Badge variant="secondary" className="max-w-full font-medium">
                            <span className="truncate">{t.tag}</span>
                          </Badge>
                        </span>
                        <span className="flex-none text-xs text-muted-foreground tabular-nums">
                          {m.tags.entryCount(t.count)}
                        </span>
                        <TagMenu
                          tag={t.tag}
                          onRename={() => setRenaming(t.tag)}
                          onDelete={() => setDeleting({ tag: t.tag, count: t.count })}
                        />
                      </li>
                    ))}
                  </ul>
                </Card>
              ) : (
                <Card className="p-5 text-center text-sm text-muted-foreground">{m.tags.noMatch}</Card>
              )}
            </section>
          </>
        )}
      </div>

      {renaming !== null && tags && (
        <RenameTagDialog from={renaming} tags={tags} onClose={() => setRenaming(null)} />
      )}
      {deleting !== null && (
        <DeleteTagDialog tag={deleting.tag} count={deleting.count} onClose={() => setDeleting(null)} />
      )}
    </div>
  )
}

function TagMenu({ tag, onRename, onDelete }: { tag: string; onRename: () => void; onDelete: () => void }) {
  const { m } = useI18n()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={m.tags.actions(tag)}
          className="text-muted-foreground hover:text-foreground"
        >
          <MoreHorizontalIcon className="size-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={onRename}>
            <PencilIcon className="size-4" aria-hidden="true" />
            <span>{m.tags.rename}</span>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link to="/history" search={{ tags: [tag] }} className="no-underline">
              <HistoryIcon className="size-4" aria-hidden="true" />
              <span>{m.tags.viewEntries}</span>
            </Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            <Trash2Icon className="size-4" aria-hidden="true" />
            <span>{m.common.delete}</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
