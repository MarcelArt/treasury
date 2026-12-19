import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { BarChart3, Coins, History, Home, Plus, Settings, Wallet } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { AppMark } from '#/components/AppMark'
import { Button } from '#/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '#/components/ui/tooltip'
import { AmountText } from '#/features/money/AmountText'
import { SyncIndicator } from '#/features/sync/SyncIndicator'
import { WalletForm } from '#/features/wallets/WalletForm'
import { useAllEntries, useWallets } from '#/lib/db/hooks'
import { useOptionalLedger } from '#/lib/db/ledger-context'
import { useI18n } from '#/lib/i18n/i18n'
import { walletBalances } from '#/lib/ledger/balance'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'
import { SIDE_NAV_ITEMS } from './nav-items'
import type { NavKey } from './nav-items'

const NAV_ICONS: Record<NavKey, LucideIcon> = {
  home: Home,
  wallets: Wallet,
  gold: Coins,
  history: History,
  summary: BarChart3,
  settings: Settings,
}

function walletMonogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase()
  return name.trim().slice(0, 2).toUpperCase()
}

/**
 * Tablet & Desktop sidebar navigation:
 * - Tablet (768–1023px): 56px icon rail with tooltips and wallet monograms.
 * - Desktop (>= 1024px): 212px expanded sidebar with Active wallets + live balances,
 *   or 52px collapsed icon rail (persisted per device via `sidebarCollapsed`).
 */
export function SideNav() {
  const { m } = useI18n()
  const { sidebarCollapsed } = useDeviceSettings()
  const ledger = useOptionalLedger()

  return (
    <aside
      data-collapsed={sidebarCollapsed ? 'true' : 'false'}
      className={cn(
        'sticky top-0 hidden h-dvh flex-col overflow-y-auto border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex md:w-[56px]',
        sidebarCollapsed ? 'lg:w-[52px]' : 'lg:w-[212px]',
      )}
    >
      <div
        className={cn(
          'flex h-[calc(2.75rem+var(--sa-top))] flex-none items-center gap-2 border-b border-sidebar-border pt-[var(--sa-top)]',
          sidebarCollapsed ? 'justify-center px-0' : 'justify-center px-0 lg:justify-start lg:px-3',
        )}
      >
        <AppMark size={24} className="rounded-md" />
        <span
          className={cn(
            'truncate text-sm font-semibold tracking-[-0.01em] text-sidebar-foreground',
            sidebarCollapsed ? 'hidden' : 'hidden lg:inline',
          )}
        >
          {m.appName}
        </span>
      </div>

      <nav aria-label={m.nav.label} className="flex flex-col gap-0.5 p-2">
        {SIDE_NAV_ITEMS.map((item) => {
          const NavIcon = NAV_ICONS[item.key]
          return (
            <Tooltip key={item.key}>
              <TooltipTrigger asChild>
                <Link
                  to={item.to}
                  activeOptions={{ exact: item.exact }}
                  className={cn(
                    'flex items-center rounded-md border text-[13px] no-underline transition-colors',
                    sidebarCollapsed
                      ? 'h-[34px] justify-center px-0'
                      : 'h-[34px] justify-center px-0 lg:h-[30px] lg:justify-start lg:gap-2 lg:px-2',
                  )}
                  activeProps={{
                    className:
                      'border-sidebar-border bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-[inset_2px_0_0_var(--primary)]',
                  }}
                  inactiveProps={{
                    className:
                      'border-transparent font-medium text-muted-foreground hover:bg-muted hover:text-sidebar-foreground',
                  }}
                >
                  <NavIcon className="size-4 flex-none" aria-hidden="true" />
                  <span className={sidebarCollapsed ? 'sr-only' : 'sr-only lg:not-sr-only lg:truncate'}>
                    {m.nav[item.key]}
                  </span>
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right" className={sidebarCollapsed ? undefined : 'lg:hidden'}>
                {m.nav[item.key]}
              </TooltipContent>
            </Tooltip>
          )
        })}
      </nav>

      {ledger && <SidebarWallets collapsed={sidebarCollapsed} />}

      <div
        className={cn(
          'mt-auto flex items-center border-t border-sidebar-border py-2',
          sidebarCollapsed ? 'justify-center px-0' : 'justify-center px-0 lg:justify-start lg:px-2.5',
        )}
      >
        <SyncIndicator compact collapseLabel={sidebarCollapsed ? 'always' : 'below-lg'} />
      </div>
    </aside>
  )
}

function SidebarWallets({ collapsed }: { collapsed: boolean }) {
  const { m } = useI18n()
  const { privacyMode } = useDeviceSettings()
  const activeWallets = useWallets()
  const entries = useAllEntries()
  const balances = useMemo(() => walletBalances(entries ?? []), [entries])
  const [creatingWallet, setCreatingWallet] = useState(false)

  if (!activeWallets) return null

  return (
    <>
      <div className="flex flex-col gap-0.5 border-t border-sidebar-border p-2">
        {!collapsed && (
          <div className="hidden items-center justify-between px-2 pb-1 lg:flex">
            <span className="text-xs font-medium text-muted-foreground">{m.wallets.activeGroup}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-6 text-muted-foreground hover:text-sidebar-foreground"
              aria-label={m.wallets.newWallet}
              onClick={() => setCreatingWallet(true)}
            >
              <Plus className="size-3.5" />
            </Button>
          </div>
        )}
        {activeWallets.map((wallet) => {
          const balance = balances.get(wallet.id) ?? 0
          return (
            <Tooltip key={wallet.id}>
              <TooltipTrigger asChild>
                <Link
                  to="/wallets/$walletId"
                  params={{ walletId: wallet.id }}
                  className={cn(
                    'flex items-center rounded-md border text-[13px] no-underline transition-colors',
                    collapsed
                      ? 'h-[34px] justify-center px-0'
                      : 'h-[34px] justify-center px-0 lg:h-8 lg:justify-between lg:gap-2 lg:px-2',
                  )}
                  activeProps={{
                    className:
                      'border-sidebar-border bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-[inset_2px_0_0_var(--primary)]',
                  }}
                  inactiveProps={{
                    className:
                      'border-transparent font-medium text-sidebar-foreground hover:bg-muted hover:text-sidebar-foreground',
                  }}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'relative items-center justify-center text-xs font-semibold',
                      collapsed ? 'inline-flex' : 'inline-flex lg:hidden',
                    )}
                  >
                    {walletMonogram(wallet.name)}
                    {balance < 0 && !privacyMode && (
                      <span className="absolute -top-0.5 -right-1.5 size-1.5 rounded-full bg-expense" />
                    )}
                  </span>
                  <span
                    className={cn(
                      collapsed
                        ? 'sr-only'
                        : 'sr-only lg:not-sr-only lg:flex lg:min-w-0 lg:flex-1 lg:items-center lg:justify-between lg:gap-2',
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className={cn(
                          'size-1.5 flex-none rounded-full',
                          privacyMode ? 'bg-muted-foreground/50' : balance < 0 ? 'bg-expense' : 'bg-income',
                        )}
                      />
                      <span className="truncate">{wallet.name}</span>
                    </span>
                    <AmountText
                      amount={balance}
                      currency={wallet.currency}
                      tone="balance"
                      className={cn('text-xs font-medium', (privacyMode || balance >= 0) && 'text-muted-foreground')}
                    />
                  </span>
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right" className={collapsed ? undefined : 'lg:hidden'}>
                <span className="flex items-center gap-2">
                  <span>{wallet.name}</span>
                  <AmountText amount={balance} currency={wallet.currency} tone="plain" className="opacity-80" />
                </span>
              </TooltipContent>
            </Tooltip>
          )
        })}
      </div>
      {creatingWallet && <WalletForm onClose={() => setCreatingWallet(false)} />}
    </>
  )
}
