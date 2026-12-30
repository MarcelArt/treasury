import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { ArrowDownIcon, ArrowUpIcon, MinusIcon, PlusIcon } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '#/components/ui/dialog'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '#/components/ui/drawer'
import { useIsTablet } from '#/features/shell/use-is-tablet'
import { useI18n } from '#/lib/i18n/i18n'
import { deviceSettings, useDeviceSettings } from '#/lib/settings/device-settings'
import { DEFAULT_HOME_MENU, HOME_MENU_IDS, moveMenuItem } from '#/lib/settings/home-menu'
import type { HomeMenuId } from '#/lib/settings/home-menu'
import { MenuIcon } from './MenuIcon'
import { HOME_MENU_ITEMS } from './menu-items'

/**
 * Edits Home's main menu: which shortcuts it shows and in what order. Changes
 * apply at once. A `Drawer` on phones, a `Dialog` from tablets up.
 */
export function HomeMenuEditor({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { m } = useI18n()
  const isTablet = useIsTablet()
  if (!open) return null

  if (isTablet) {
    return (
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>{m.home.editMenuTitle}</DialogTitle>
            <DialogDescription>{m.home.editMenuHint}</DialogDescription>
          </DialogHeader>
          <MenuLists onDone={() => onOpenChange(false)} />
        </DialogContent>
      </Dialog>
    )
  }
  return (
    <Drawer open onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{m.home.editMenuTitle}</DrawerTitle>
          <DrawerDescription>{m.home.editMenuHint}</DrawerDescription>
        </DrawerHeader>
        <div className="overflow-y-auto px-4 pt-1 pb-[calc(16px+var(--sa-bottom))]">
          <MenuLists onDone={() => onOpenChange(false)} />
        </div>
      </DrawerContent>
    </Drawer>
  )
}

function MenuLists({ onDone }: { onDone: () => void }) {
  const { m } = useI18n()
  const { homeMenu } = useDeviceSettings()
  const root = useRef<HTMLDivElement>(null)
  /** The control to focus after a change, since the one pressed moves or goes away. */
  const refocus = useRef<string | null>(null)
  const available = HOME_MENU_IDS.filter((id) => !homeMenu.includes(id))
  const isDefault = homeMenu.join() === DEFAULT_HOME_MENU.join()

  function change(next: readonly HomeMenuId[], focus: string) {
    refocus.current = focus
    deviceSettings.update({ homeMenu: next })
  }

  useEffect(() => {
    if (refocus.current === null) return
    root.current?.querySelector<HTMLElement>(`[data-control="${refocus.current}"]`)?.focus()
    refocus.current = null
  }, [homeMenu])

  return (
    <div ref={root} className="flex flex-col gap-4">
      <MenuList title={m.home.menuShown} empty={homeMenu.length === 0 ? m.home.menuEmpty : null}>
        {homeMenu.map((id, index) => {
          const label = HOME_MENU_ITEMS[id].label(m)
          return (
            <MenuRow key={id} id={id}>
              <RowButton
                control={`up:${id}`}
                icon={ArrowUpIcon}
                label={m.home.moveUp(label)}
                disabled={index === 0}
                onClick={() => change(moveMenuItem(homeMenu, id, -1), `up:${id}`)}
              />
              <RowButton
                control={`down:${id}`}
                icon={ArrowDownIcon}
                label={m.home.moveDown(label)}
                disabled={index === homeMenu.length - 1}
                onClick={() => change(moveMenuItem(homeMenu, id, 1), `down:${id}`)}
              />
              <RowButton
                control={`remove:${id}`}
                icon={MinusIcon}
                label={m.home.removeFromMenu(label)}
                onClick={() => change(homeMenu.filter((other) => other !== id), `add:${id}`)}
              />
            </MenuRow>
          )
        })}
      </MenuList>

      <MenuList title={m.home.menuAvailable} empty={available.length === 0 ? m.home.menuAllShown : null}>
        {available.map((id) => (
          <MenuRow key={id} id={id}>
            <RowButton
              control={`add:${id}`}
              icon={PlusIcon}
              label={m.home.addToMenu(HOME_MENU_ITEMS[id].label(m))}
              onClick={() => change([...homeMenu, id], `remove:${id}`)}
            />
          </MenuRow>
        ))}
      </MenuList>

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="flex-1 md:h-9 md:flex-none"
          disabled={isDefault}
          onClick={() => deviceSettings.update({ homeMenu: DEFAULT_HOME_MENU })}
        >
          {m.home.resetMenu}
        </Button>
        <Button type="button" size="lg" className="flex-1 md:h-9 md:flex-none" onClick={onDone}>
          {m.home.done}
        </Button>
      </div>
    </div>
  )
}

function MenuList({ title, empty, children }: { title: string; empty: string | null; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1">
      <h3 id={id} className="text-sm font-semibold text-foreground">
        {title}
      </h3>
      {empty ? (
        <p className="py-2 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul aria-labelledby={id} className="divide-y divide-border">
          {children}
        </ul>
      )}
    </section>
  )
}

function MenuRow({ id, children }: { id: HomeMenuId; children: ReactNode }) {
  const { m } = useI18n()
  const item = HOME_MENU_ITEMS[id]
  return (
    <li className="flex min-h-14 items-center gap-3 py-1.5">
      <MenuIcon item={item} size="sm" />
      <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-foreground">{item.label(m)}</span>
      <span className="flex flex-none">{children}</span>
    </li>
  )
}

/** `aria-disabled` rather than `disabled`, so moving an item to an end keeps the focus on its button. */
function RowButton({
  control,
  icon: Icon,
  label,
  disabled = false,
  onClick,
}: {
  control: string
  icon: LucideIcon
  label: string
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-lg"
      data-control={control}
      aria-label={label}
      aria-disabled={disabled}
      className="text-foreground aria-disabled:cursor-default aria-disabled:opacity-35 aria-disabled:hover:bg-transparent md:size-9"
      onClick={() => {
        if (!disabled) onClick()
      }}
    >
      <Icon className="size-[18px]" aria-hidden="true" />
    </Button>
  )
}
