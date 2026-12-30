import { cn } from '#/lib/utils'

/** The app mark: a pocket calculator reduced to its readout window and its one commit key. */
export function AppMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg
      className={cn('flex-none', className)}
      style={{ borderRadius: (size * 14) / 64 }}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="14" fill="#252220" />
      <rect x="10" y="11" width="44" height="20" rx="6" fill="#110e0b" />
      <rect x="27" y="18" width="21" height="6" rx="3" fill="#ede0c4" />
      <circle cx="20" cy="45" r="7" fill="#4f4d4a" />
      <circle cx="42" cy="44.5" r="10" fill="#e6b642" />
    </svg>
  )
}
