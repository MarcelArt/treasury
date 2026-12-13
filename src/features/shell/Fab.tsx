import { Link } from '@tanstack/react-router'
import { useI18n } from '#/lib/i18n/i18n'
import { Icon } from '#/features/ui/Icon'

/**
 * Both "Add entry" commit keys link to /entries/new, which arrives in step 08.
 * Until then they are hidden. Step 08 removes this flag and the
 * `@ts-expect-error` lines below (TypeScript flags them once the route exists).
 */
export const SHOW_FAB = false

/** Phone: the round mustard + key, above the bottom navigation. */
export function Fab() {
  const { m } = useI18n()
  if (!SHOW_FAB) return null
  return (
    <Link
      // @ts-expect-error the /entries/new route arrives in step 08
      to="/entries/new"
      aria-label={m.nav.add}
      className="commit fixed right-[18px] bottom-[calc(72px+var(--sa-bottom))] z-50 grid size-16 place-items-center rounded-full md:hidden"
    >
      <Icon name="plus" size={28} strokeWidth={2.25} />
    </Link>
  )
}

/** Tablet: the full-width Add entry key in the side navigation. */
export function AddEntryKey() {
  const { m } = useI18n()
  if (!SHOW_FAB) return null
  return (
    <Link
      // @ts-expect-error the /entries/new route arrives in step 08
      to="/entries/new"
      className="commit mx-0.5 mt-[18px] flex h-[52px] items-center justify-center gap-2 rounded-pill text-[15px] font-bold no-underline"
    >
      <Icon name="plus" strokeWidth={2.25} />
      <span>{m.nav.add}</span>
    </Link>
  )
}
