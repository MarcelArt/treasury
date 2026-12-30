import { useId, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { SlidersHorizontalIcon } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { useI18n } from '#/lib/i18n/i18n'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { HomeMenuEditor } from './HomeMenuEditor'
import { MenuIcon } from './MenuIcon'
import { SectionHeading } from './SectionHeading'
import { HOME_MENU_ITEMS } from './menu-items'

const TILE = 'group flex w-full min-w-0 flex-col items-center gap-2 rounded-lg py-1.5 text-center no-underline'
const LABEL = 'w-full text-[13px] leading-tight font-medium text-balance text-foreground'

/** Home's main menu: the shortcuts the person chose, in their order, and Edit to change them. */
export function HomeMenu({ onNewWallet, onAddGold }: { onNewWallet: () => void; onAddGold: () => void }) {
  const { m } = useI18n()
  const { homeMenu } = useDeviceSettings()
  const [editing, setEditing] = useState(false)
  const titleId = useId()

  return (
    <nav aria-labelledby={titleId} className="flex flex-col gap-2">
      <SectionHeading id={titleId} title={m.home.menu}>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="touch-hit -mr-2.5"
          aria-haspopup="dialog"
          aria-label={m.home.editMenuTitle}
          onClick={() => setEditing(true)}
        >
          <SlidersHorizontalIcon data-icon="inline-start" />
          {m.home.editMenu}
        </Button>
      </SectionHeading>

      {homeMenu.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">{m.home.menuEmpty}</p>
      ) : (
        <ul className="-mx-3 grid grid-cols-4 gap-y-2 md:flex md:flex-wrap md:gap-x-3">
          {homeMenu.map((id) => {
            const item = HOME_MENU_ITEMS[id]
            const content = (
              <>
                <MenuIcon item={item} />
                <span className={LABEL}>{item.label(m)}</span>
              </>
            )
            return (
              <li key={id} className="min-w-0 md:w-20">
                {typeof item.target === 'string' ? (
                  <button
                    type="button"
                    onClick={item.target === 'new-wallet' ? onNewWallet : onAddGold}
                    className={`${TILE} cursor-pointer`}
                  >
                    {content}
                  </button>
                ) : (
                  <Link {...item.target} className={TILE}>
                    {content}
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <HomeMenuEditor open={editing} onOpenChange={setEditing} />
    </nav>
  )
}
