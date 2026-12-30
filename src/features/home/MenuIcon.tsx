import { PlusIcon } from 'lucide-react'
import { cn } from '#/lib/utils'
import type { HomeMenuItem } from './menu-items'

/** A shortcut's tile: its icon on a small card, with a + when it opens a form. */
export function MenuIcon({ item, size = 'md' }: { item: HomeMenuItem; size?: 'sm' | 'md' }) {
  const Icon = item.icon
  const small = size === 'sm'
  return (
    <span
      className={cn(
        'relative grid flex-none place-items-center text-foreground transition-colors',
        small
          ? 'size-10 rounded-md bg-secondary'
          : 'size-14 rounded-lg border border-border bg-card group-hover:border-input group-hover:bg-accent',
      )}
    >
      <Icon className={small ? 'size-5' : 'size-[26px]'} strokeWidth={1.7} aria-hidden="true" />
      {typeof item.target === 'string' && (
        <span
          aria-hidden="true"
          className={cn(
            'absolute -right-1 -bottom-1 grid place-items-center rounded-full bg-foreground text-background ring-2',
            small ? 'size-4 ring-popover' : 'size-5 ring-background',
          )}
        >
          <PlusIcon className={small ? 'size-2.5' : 'size-3'} strokeWidth={3} />
        </span>
      )}
    </span>
  )
}
