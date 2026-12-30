import { CoinsIcon, DatabaseBackupIcon, ReceiptTextIcon, TagIcon, WalletIcon } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { LinkProps } from '@tanstack/react-router'
import type { Messages } from '#/lib/i18n/messages.en'
import type { HomeMenuId } from '#/lib/settings/home-menu'

export interface HomeMenuItem {
  icon: LucideIcon
  label: (m: Messages) => string
  /** Where it goes, or which form it opens on Home (drawn with a small +). */
  target: LinkProps | 'new-wallet' | 'add-gold'
}

/** Every shortcut the main menu can show. A new one also needs its id in `HOME_MENU_IDS`. */
export const HOME_MENU_ITEMS: Record<HomeMenuId, HomeMenuItem> = {
  wallets: { icon: WalletIcon, label: (m) => m.nav.wallets, target: { to: '/wallets' } },
  gold: { icon: CoinsIcon, label: (m) => m.gold.title, target: { to: '/gold' } },
  'gold-prices': {
    icon: ReceiptTextIcon,
    label: (m) => m.home.goldPrices,
    target: { to: '/gold', search: { prices: 'antam' } },
  },
  'new-wallet': { icon: WalletIcon, label: (m) => m.wallets.newWallet, target: 'new-wallet' },
  'add-gold': { icon: CoinsIcon, label: (m) => m.gold.addGold, target: 'add-gold' },
  tags: { icon: TagIcon, label: (m) => m.tags.title, target: { to: '/tags' } },
  backup: { icon: DatabaseBackupIcon, label: (m) => m.backup.title, target: { to: '/settings', hash: 'backup' } },
}
