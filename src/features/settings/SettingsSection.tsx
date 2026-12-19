import type { ReactNode } from 'react'

/** One Settings section: a heading over its card/controls. `anchor` gives it a stable `#hash` to link to. */
export function SettingsSection({
  id,
  title,
  anchor,
  children,
}: {
  id: string
  title: string
  anchor?: string
  children: ReactNode
}) {
  return (
    <section id={anchor} aria-labelledby={id} className="flex scroll-mt-16 flex-col gap-2">
      <h2 id={id} className="text-[15px] font-semibold text-foreground">
        {title}
      </h2>
      {children}
    </section>
  )
}
