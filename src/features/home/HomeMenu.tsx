import { useId } from 'react'
import { Link } from '@tanstack/react-router'
import type { LinkProps } from '@tanstack/react-router'
import { CoinsIcon, DatabaseBackup, PlusIcon, ReceiptText, Settings, Tag, WalletIcon } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'

type MenuItem =
  | { key: string; label: string; icon: LucideIcon; link: LinkProps }
  | { key: string; label: string; icon: LucideIcon; onSelect: () => void }

const TILE =
  'group flex min-w-0 flex-col items-center gap-1.5 rounded-lg px-1 py-2 text-center no-underline outline-none transition-colors hover:bg-accent/60 focus-visible:ring-[3px] focus-visible:ring-ring/50'
const ICON_BOX =
  'relative flex size-12 items-center justify-center rounded-xl bg-muted text-foreground transition-colors group-hover:bg-background md:size-11'
const LABEL = 'w-full text-[13px] leading-tight font-medium text-balance text-foreground'

/**
 * Home's shortcuts to what has no tab of its own: starting a wallet or a gold
 * holding, the public gold price list, tags, backup and settings. Wallets,
 * Gold, History and Summary already sit in the navigation and in the portfolio
 * card above, so they are not repeated here.
 */
export function HomeMenu({ onNewWallet, onAddGold }: { onNewWallet: () => void; onAddGold: () => void }) {
  const { m } = useI18n()
  const titleId = useId()

  const items: MenuItem[] = [
    { key: 'new-wallet', label: m.wallets.newWallet, icon: WalletIcon, onSelect: onNewWallet },
    { key: 'add-gold', label: m.gold.addGold, icon: CoinsIcon, onSelect: onAddGold },
    { key: 'prices', label: m.home.goldPrices, icon: ReceiptText, link: { to: '/gold', search: { prices: 'antam' } } },
    { key: 'tags', label: m.tags.title, icon: Tag, link: { to: '/tags' } },
    { key: 'backup', label: m.backup.title, icon: DatabaseBackup, link: { to: '/settings', hash: 'backup' } },
    { key: 'settings', label: m.nav.settings, icon: Settings, link: { to: '/settings' } },
  ]

  return (
    <nav aria-labelledby={titleId} className="rounded-lg border border-border bg-card px-1.5 py-2 md:px-2">
      <h2 id={titleId} className="sr-only">
        {m.home.menu}
      </h2>
      <ul className="grid grid-cols-3 gap-x-0.5 gap-y-1 md:grid-cols-6">
        {items.map((item) => {
          const Icon = item.icon
          const content = (
            <>
              <span className={ICON_BOX}>
                <Icon className="size-[22px]" strokeWidth={1.75} aria-hidden="true" />
                {'onSelect' in item && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-1 -bottom-1 grid size-[18px] place-items-center rounded-full bg-card text-foreground ring-1 ring-border"
                  >
                    <PlusIcon className="size-3" strokeWidth={2.5} />
                  </span>
                )}
              </span>
              <span className={LABEL}>{item.label}</span>
            </>
          )
          return (
            <li key={item.key} className="min-w-0">
              {'link' in item ? (
                <Link {...item.link} className={TILE}>
                  {content}
                </Link>
              ) : (
                <button type="button" onClick={item.onSelect} className={`${TILE} w-full cursor-pointer`}>
                  {content}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
