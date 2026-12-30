import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithRouter } from '#/test/render'
import { renderApp } from '#/test/render-app'
import { DeviceProviders } from '#/lib/settings/device-providers'
import { deviceSettings } from '#/lib/settings/device-settings'
import { en } from '#/lib/i18n/messages.en'
import { id } from '#/lib/i18n/messages.id'
import { SyncContext } from '#/features/sync/SyncProvider'
import type { SyncApi } from '#/features/sync/SyncProvider'
import { AppShell } from './AppShell'
import { ScreenHeader } from './ScreenHeader'

const BOTTOM_LABELS = ['home', 'summary', 'history', 'settings'] as const
const SIDE_LABELS = ['home', 'wallets', 'gold', 'summary', 'history', 'settings'] as const
const plain = (text: string | null) => text?.replace(/\u00a0/g, ' ')

function renderShell(path = '/history', title = en.nav.history) {
  return renderWithRouter(
    <AppShell>
      <ScreenHeader title={title} />
      <p>content</p>
    </AppShell>,
    { path, extraPaths: ['/wallets', '/gold', '/history', '/summary', '/settings'], wrapper: DeviceProviders },
  )
}

describe('AppShell', () => {
  it('renders Home, Summary, History and Settings in BottomNav, and those plus Wallets and Gold in SideNav', async () => {
    await renderShell()

    const navs = await screen.findAllByRole('navigation')
    expect(navs).toHaveLength(2) // side (tablet/desktop) and bottom (phone); CSS shows one
    const sideNav = within(screen.getByRole('complementary')).getByRole('navigation')
    const bottomNav = navs.find((n) => n !== sideNav)!

    for (const key of SIDE_LABELS) {
      const link = within(sideNav).getByRole('link', { name: en.nav[key] })
      if (key === 'history') expect(link).toHaveAttribute('aria-current', 'page')
      else expect(link).not.toHaveAttribute('aria-current')
    }

    for (const key of BOTTOM_LABELS) {
      const link = within(bottomNav).getByRole('link', { name: en.nav[key] })
      if (key === 'history') expect(link).toHaveAttribute('aria-current', 'page')
      else expect(link).not.toHaveAttribute('aria-current')
    }
    const order = (nav: HTMLElement) => within(nav).getAllByRole('link').map((link) => link.textContent)
    expect(order(bottomNav)).toEqual(BOTTOM_LABELS.map((key) => en.nav[key]))
    expect(order(sideNav)).toEqual(SIDE_LABELS.map((key) => en.nav[key]))
    expect(screen.getByText('content')).toBeInTheDocument()
  })

  it('shows the labels in Indonesian', async () => {
    deviceSettings.update({ language: 'id' })
    await renderShell()

    const sideNav = within(await screen.findByRole('complementary')).getByRole('navigation')
    const navs = screen.getAllByRole('navigation')
    const bottomNav = navs.find((n) => n !== sideNav)!
    for (const key of SIDE_LABELS) {
      expect(within(sideNav).getByRole('link', { name: id.nav[key] })).toBeInTheDocument()
    }
    for (const key of BOTTOM_LABELS) {
      expect(within(bottomNav).getByRole('link', { name: id.nav[key] })).toBeInTheDocument()
    }
  })

  it('retires the global Add entry FAB and sidebar button', async () => {
    await renderShell()
    await screen.findAllByRole('navigation')

    expect(screen.queryByRole('link', { name: en.nav.add })).toBeNull()
  })

  it('navigates to Gold and Settings from shell links', async () => {
    const user = userEvent.setup()
    await renderShell()

    const [nav] = await screen.findAllByRole('navigation')
    await user.click(within(nav).getByRole('link', { name: en.nav.gold }))
    expect(await screen.findByTestId('route:/gold')).toBeInTheDocument()
  })

  it('puts Sync in the middle of the bottom bar', async () => {
    const user = userEvent.setup()
    const syncNow = vi.fn(async () => {})
    const sync: SyncApi = {
      state: { phase: 'idle', error: null, lastSyncedAt: null },
      pending: 2,
      syncNow,
      trigger: vi.fn(async () => {}),
    }
    await renderWithRouter(
      <SyncContext.Provider value={sync}>
        <AppShell>
          <p>content</p>
        </AppShell>
      </SyncContext.Provider>,
      { path: '/', extraPaths: ['/summary', '/history', '/settings'], wrapper: DeviceProviders },
    )
    const sideNav = within(await screen.findByRole('complementary')).getByRole('navigation')
    const bottomNav = screen.getAllByRole('navigation').find((n) => n !== sideNav)!
    const key = within(bottomNav).getByRole('button', { name: en.sync.syncNow })
    expect([...bottomNav.children].findIndex((child) => child.contains(key))).toBe(2)
    expect(key).toHaveAccessibleDescription(en.sync.waiting(2))

    await user.click(key)
    expect(syncNow).toHaveBeenCalledTimes(1)
  })

  it('lists active wallets with live balances in the desktop sidebar and navigates on click', async () => {
    const user = userEvent.setup()
    let pribadiId = ''

    const { router } = await renderApp(
      <AppShell>
        <ScreenHeader title={en.nav.home} />
      </AppShell>,
      {
        path: '/',
        extraPaths: ['/wallets', '/wallets/$walletId', '/gold', '/history', '/summary', '/settings'],
        seed: async (repo) => {
          const pribadi = await repo.createWallet({ name: 'Pribadi', currency: 'IDR' })
          pribadiId = pribadi.id
          await repo.addEntry({
            walletId: pribadi.id,
            kind: 'income',
            amount: 481_250_000,
            description: 'Salary',
            tags: [],
          })

          const sewa = await repo.createWallet({ name: 'Sewa rumah', currency: 'IDR' })
          await repo.addEntry({
            walletId: sewa.id,
            kind: 'expense',
            amount: 125_000_000,
            description: 'Roof repair',
            tags: [],
          })

          const archived = await repo.createWallet({ name: 'Old fund', currency: 'IDR' })
          await repo.updateWallet(archived.id, { archived: true })
        },
      },
    )

    const sidebar = await screen.findByRole('complementary')
    const pribadiLink = await within(sidebar).findByRole('link', { name: /Pribadi/ })
    const sewaLink = within(sidebar).getByRole('link', { name: /Sewa rumah/ })

    expect(plain(pribadiLink.querySelector('[data-sign]')?.textContent ?? null)).toBe('IDR 4,812,500')
    const sewaAmount = sewaLink.querySelector('[data-sign]')
    expect(sewaAmount).toHaveAttribute('data-sign', 'negative')
    expect(sewaAmount).toHaveClass('text-expense')
    expect(plain(sewaAmount?.textContent ?? null)).toBe('−IDR 1,250,000')
    expect(within(sidebar).queryByText('Old fund')).not.toBeInTheDocument()

    await user.click(pribadiLink)
    expect(await screen.findByTestId('route:/wallets/$walletId')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(`/wallets/${pribadiId}`)
  })

  it('keeps one top bar on every screen: the app name, the privacy toggle and Sign out', async () => {
    const user = userEvent.setup()
    const { router } = await renderApp(
      <AppShell>
        <ScreenHeader title={en.nav.gold} back="/" actions={<button type="button">Add gold</button>} />
      </AppShell>,
      { path: '/gold', extraPaths: ['/'] },
    )

    const bar = await screen.findByRole('banner')
    expect(bar).toHaveTextContent('Treasury')
    expect(within(bar).getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      en.nav.toggleSidebar,
      en.privacy.hideAmounts,
      en.auth.signOut,
    ])
    // Settings has its tab, and the screen's own title and actions their row below.
    expect(within(bar).queryByRole('link')).not.toBeInTheDocument()
    expect(within(bar).queryByRole('heading')).not.toBeInTheDocument()
    const title = screen.getByRole('heading', { level: 1, name: en.nav.gold })
    expect(within(screen.getByRole('main')).getByRole('button', { name: 'Add gold' })).toBeInTheDocument()
    expect(bar.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    await user.click(within(bar).getByRole('button', { name: en.auth.signOut }))
    expect(await screen.findByRole('dialog', { name: en.auth.signOutTitle })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/gold')
  })

  it('persists desktop sidebar collapse when the topbar toggle is clicked', async () => {
    const user = userEvent.setup()
    await renderShell()

    const toggle = await screen.findByRole('button', { name: en.nav.toggleSidebar })
    expect(deviceSettings.get().sidebarCollapsed).toBe(false)
    expect(toggle).toHaveAttribute('aria-pressed', 'false')

    await user.click(toggle)
    expect(deviceSettings.get().sidebarCollapsed).toBe(true)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('complementary')).toHaveAttribute('data-collapsed', 'true')

    await user.click(toggle)
    expect(deviceSettings.get().sidebarCollapsed).toBe(false)
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
  })

  it('toggles global privacy mode from the top bar and masks sidebar wallet cues', async () => {
    const user = userEvent.setup()
    await renderApp(
      <AppShell>
        <ScreenHeader title={en.nav.history} />
      </AppShell>,
      {
        path: '/',
        extraPaths: ['/wallets', '/wallets/$walletId', '/gold', '/history', '/summary', '/settings'],
        seed: async (repo) => {
          const sewa = await repo.createWallet({ name: 'Sewa rumah', currency: 'IDR' })
          await repo.addEntry({
            walletId: sewa.id,
            kind: 'expense',
            amount: 125_000_000,
            description: 'Roof repair',
            tags: [],
          })
        },
      },
    )

    const sidebar = await screen.findByRole('complementary')
    const sewaLink = await within(sidebar).findByRole('link', { name: /Sewa rumah/ })
    expect(sewaLink.querySelector('.bg-expense')).not.toBeNull()

    const hideButton = screen.getByRole('button', { name: en.privacy.hideAmounts })
    expect(hideButton).toHaveAttribute('aria-pressed', 'false')
    expect(deviceSettings.get().privacyMode).toBe(false)

    await user.click(hideButton)

    const showButton = screen.getByRole('button', { name: en.privacy.showAmounts })
    expect(showButton).toHaveAttribute('aria-pressed', 'true')
    expect(deviceSettings.get().privacyMode).toBe(true)

    const maskedAmount = sewaLink.querySelector('[data-masked="true"]')
    expect(maskedAmount).toHaveTextContent('••••••')
    expect(maskedAmount).toHaveAttribute('data-sign', 'masked')
    expect(sewaLink.querySelector('.bg-expense')).toBeNull()
    expect(sewaLink.querySelector('.bg-income')).toBeNull()

    await user.click(showButton)
    expect(deviceSettings.get().privacyMode).toBe(false)
    expect(screen.getByRole('button', { name: en.privacy.hideAmounts })).toHaveAttribute('aria-pressed', 'false')
  })
})
