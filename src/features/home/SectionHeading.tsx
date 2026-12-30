import type { ReactNode } from 'react'

/** The heading row of a Home section: its title, and one quiet action at the right. */
export function SectionHeading({ id, title, children }: { id: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-8 items-center justify-between gap-3">
      <h2 id={id} className="text-[17px] font-semibold tracking-[-0.01em] text-foreground">
        {title}
      </h2>
      {children}
    </div>
  )
}

/** The icon link at the right of a heading, to the section's own screen. */
export const HEADING_LINK =
  'touch-hit -mr-1.5 inline-flex size-8 flex-none items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground'
