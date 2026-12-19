import type { Messages } from '#/lib/i18n/messages.en'

export type NavKey = Exclude<keyof Messages['nav'], 'label' | 'add' | 'toggleSidebar'>

/** All six sidebar destinations, in nav order. The key names both the label (`m.nav[key]`) and the icon. */
export const SIDE_NAV_ITEMS = [
  { to: '/', key: 'home', exact: true },
  { to: '/wallets', key: 'wallets', exact: false },
  { to: '/gold', key: 'gold', exact: false },
  { to: '/history', key: 'history', exact: false },
  { to: '/summary', key: 'summary', exact: false },
  { to: '/settings', key: 'settings', exact: false },
] as const satisfies readonly { to: string; key: NavKey; exact: boolean }[]

/** Phone bottom bar stays at 5 tabs; Settings moves to the mobile topbar gear button. */
export const BOTTOM_NAV_ITEMS = SIDE_NAV_ITEMS.filter((item) => item.key !== 'settings')
