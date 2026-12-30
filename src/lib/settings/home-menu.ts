/**
 * The shortcuts Home's main menu can show. The person picks which ones and in
 * what order; the choice is a device setting. Ids are stored, so never rename one.
 */
export const HOME_MENU_IDS = [
  'wallets',
  'gold',
  'gold-prices',
  'new-wallet',
  'add-gold',
  'tags',
  'backup',
] as const

export type HomeMenuId = (typeof HOME_MENU_IDS)[number]

export const DEFAULT_HOME_MENU: readonly HomeMenuId[] = ['wallets', 'gold']

function isHomeMenuId(value: unknown): value is HomeMenuId {
  return HOME_MENU_IDS.includes(value as HomeMenuId)
}

/**
 * A stored menu: known ids once each, in their stored order. An empty list is a
 * choice (everything removed) and stays empty; anything but a list is the default.
 */
export function parseHomeMenu(value: unknown): readonly HomeMenuId[] {
  if (!Array.isArray(value)) return DEFAULT_HOME_MENU
  return [...new Set(value.filter(isHomeMenuId))]
}

/** `menu` with `id` moved one place up (-1) or down (1); unchanged at either end. */
export function moveMenuItem(menu: readonly HomeMenuId[], id: HomeMenuId, delta: -1 | 1): readonly HomeMenuId[] {
  const from = menu.indexOf(id)
  const to = from + delta
  if (from < 0 || to < 0 || to >= menu.length) return menu
  const next = [...menu]
  next.splice(from, 1)
  next.splice(to, 0, id)
  return next
}
