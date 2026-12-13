import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithRouter } from '#/test/render'
import { DeviceProviders } from '#/lib/settings/device-providers'
import { deviceSettings } from '#/lib/settings/device-settings'
import { en } from '#/lib/i18n/messages.en'
import { id } from '#/lib/i18n/messages.id'
import { AppShell } from './AppShell'

const LABELS = ['home', 'wallets', 'history', 'summary', 'settings'] as const

function renderShell() {
  return renderWithRouter(
    <AppShell>
      <p>content</p>
    </AppShell>,
    { path: '/history', extraPaths: ['/wallets', '/summary', '/settings'], wrapper: DeviceProviders },
  )
}

describe('AppShell', () => {
  it('renders every destination as a link in both navigations, with History current', async () => {
    await renderShell()

    const navs = await screen.findAllByRole('navigation')
    expect(navs).toHaveLength(2) // bottom (phone) and side (tablet); CSS shows one
    for (const nav of navs) {
      for (const key of LABELS) {
        const link = within(nav).getByRole('link', { name: en.nav[key] })
        if (key === 'history') expect(link).toHaveAttribute('aria-current', 'page')
        else expect(link).not.toHaveAttribute('aria-current')
      }
    }
    expect(screen.getByText('content')).toBeInTheDocument()
  })

  it('shows the labels in Indonesian', async () => {
    deviceSettings.update({ language: 'id' })
    await renderShell()

    const [nav] = await screen.findAllByRole('navigation')
    for (const key of LABELS) {
      expect(within(nav).getByRole('link', { name: id.nav[key] })).toBeInTheDocument()
    }
  })

  it('navigates to another destination', async () => {
    const user = userEvent.setup()
    await renderShell()

    const [nav] = await screen.findAllByRole('navigation')
    await user.click(within(nav).getByRole('link', { name: en.nav.summary }))

    expect(await screen.findByTestId('route:/summary')).toBeInTheDocument()
  })
})
