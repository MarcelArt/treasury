import type { ReactNode } from 'react'

/** One Settings section: a muted heading over its controls. */
export function SettingsSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-[18px]">
      <h2 id={id} className="mx-5 mb-1.5 text-sm font-semibold text-fg-muted md:mx-6">
        {title}
      </h2>
      {children}
    </section>
  )
}
