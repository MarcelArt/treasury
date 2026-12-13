import type { ReactNode } from 'react'

// Line icons on a 24px grid, stroked in currentColor (DESIGN.md "Icons"),
// ported from docs/design/shared/treasury-sample.js `TS.icon`.
const PATHS = {
  home: <path d="M3.5 10.5 12 3.5l8.5 7V20a.5.5 0 0 1-.5.5h-5v-6h-6v6H4a.5.5 0 0 1-.5-.5z" />,
  wallets: (
    <>
      <path d="M4 7.5h15.5a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 5 4.5h12.5v3" />
      <circle cx="16.5" cy="13.5" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  history: (
    <>
      <path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.6" />
      <path d="M4 4v4.6h4.6" />
      <path d="M12 8v4.3l3 1.8" />
    </>
  ),
  summary: <path d="M5.5 20v-8M12 20V5M18.5 20v-5.5M3 20.5h18" />,
  settings: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </>
  ),
  filter: <path d="M4 6.5h16M7 12h10M10 17.5h4" />,
  transfer: <path d="M5 8.5h13.5M15.5 5.5l3 3-3 3M19 15.5H5.5M8.5 12.5l-3 3 3 3" />,
  tag: (
    <>
      <path d="M3.5 11.6V4.5a1 1 0 0 1 1-1h7.1l8.9 8.9-8.1 8.1z" />
      <circle cx="8" cy="8" r="1.4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  cloud: <path d="M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.5 1.6A3.8 3.8 0 0 1 17.5 18.5z" />,
  cloudCheck: (
    <>
      <path d="M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.5 1.6A3.8 3.8 0 0 1 17.5 18.5z" />
      <path d="m9.5 13.5 2 2 3.5-3.5" />
    </>
  ),
  x: <path d="M6 6l12 12M18 6 6 18" />,
  chevDown: <path d="m6 9.5 6 6 6-6" />,
  chevRight: <path d="m9.5 6 6 6-6 6" />,
  chevLeft: <path d="m14.5 6-6 6 6 6" />,
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="1.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  backspace: (
    <>
      <path d="M9 5.5h10.5a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9l-6-6.5z" />
      <path d="m12 9.5 5 5M17 9.5l-5 5" />
    </>
  ),
  alert: (
    <>
      <path d="M12 4 21 19.5H3z" />
      <path d="M12 10v4.5" />
      <circle cx="12" cy="17" r=".6" fill="currentColor" />
    </>
  ),
  arrowUp: <path d="M12 19V5M6 11l6-6 6 6" />,
  arrowDown: <path d="M12 5v14M6 13l6 6 6-6" />,
  more: (
    <>
      <circle cx="5.5" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="18.5" cy="12" r="1.3" fill="currentColor" stroke="none" />
    </>
  ),
  trash: <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" />,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof PATHS

/** Decorative: always `aria-hidden`; the control around it carries the label. */
export function Icon({
  name,
  size = 22,
  strokeWidth = 1.75,
  className,
}: {
  name: IconName
  size?: number
  strokeWidth?: number
  className?: string
}) {
  return (
    <svg
      className={className ? `flex-none ${className}` : 'flex-none'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  )
}

/** The app mark: a pocket calculator reduced to its readout window and its one commit key. */
export function AppMark({ size = 28 }: { size?: number }) {
  return (
    <svg className="flex-none rounded-lg" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#252220" />
      <rect x="10" y="11" width="44" height="20" rx="6" fill="#110e0b" />
      <rect x="27" y="18" width="21" height="6" rx="3" fill="#ede0c4" />
      <circle cx="20" cy="45" r="7" fill="#4f4d4a" />
      <circle cx="42" cy="44.5" r="10" fill="#e6b642" />
    </svg>
  )
}
