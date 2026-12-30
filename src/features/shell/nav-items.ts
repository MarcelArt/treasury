import type { Messages } from '#/lib/i18n/messages.en'

export type NavKey = Exclude<keyof Messages['nav'], 'label' | 'add' | 'sync' | 'toggleSidebar'>

/** All six side rail destinations, in nav order. The key names both the label (`m.nav[key]`) and the icon. */
export const SIDE_NAV_ITEMS = [
  { to: '/', key: 'home', exact: true },
  { to: '/wallets', key: 'wallets', exact: false },
  { to: '/gold', key: 'gold', exact: false },
  { to: '/summary', key: 'summary', exact: false },
  { to: '/history', key: 'history', exact: false },
  { to: '/settings', key: 'settings', exact: false },
] as const satisfies readonly { to: string; key: NavKey; exact: boolean }[]

/**
 * The phone bottom bar: two destinations either side of the Sync key. Wallets
 * and Gold are not here; Home's main menu leads to them.
 */
export const BOTTOM_NAV_ITEMS = {
  start: SIDE_NAV_ITEMS.filter((item) => item.key === 'home' || item.key === 'summary'),
  end: SIDE_NAV_ITEMS.filter((item) => item.key === 'history' || item.key === 'settings'),
}
