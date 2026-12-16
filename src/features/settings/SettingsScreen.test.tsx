import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithRouter } from '#/test/render'
import { TEST_SESSION, createFakeServices, servicesWrapper, signIn } from '#/test/services'
import { SessionProvider } from '#/features/auth/SessionProvider'
import { LedgerProvider } from '#/lib/db/ledger-context'
import { SETTINGS_KEY } from '#/lib/settings/device-settings'
import { id } from '#/lib/i18n/messages.id'
import { SettingsScreen } from './SettingsScreen'

function renderSettings() {
  signIn()
  const { services } = createFakeServices()
  return renderWithRouter(
    <SessionProvider>
      <LedgerProvider accountId={TEST_SESSION.accountId}>
        <SettingsScreen />
      </LedgerProvider>
    </SessionProvider>,
    { path: '/settings', wrapper: servicesWrapper(services) },
  )
}

describe('SettingsScreen', () => {
  it('switches the language to Bahasa Indonesia', async () => {
    const user = userEvent.setup()
    await renderSettings()

    await user.click(await screen.findByRole('radio', { name: 'Bahasa Indonesia' }))

    expect(await screen.findByRole('heading', { name: id.settings.language })).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('id')
    expect(screen.getByRole('radio', { name: 'Bahasa Indonesia' })).toBeChecked()
    expect(localStorage.getItem(SETTINGS_KEY)).toContain('"language":"id"')
  })

  it('switches the theme to Dark', async () => {
    const user = userEvent.setup()
    await renderSettings()

    await user.click(await screen.findByRole('radio', { name: 'Dark' }))

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked()
  })

  it('moves the theme with the arrow keys', async () => {
    const user = userEvent.setup()
    await renderSettings()

    const system = await screen.findByRole('radio', { name: 'System' })
    expect(system).toBeChecked()
    system.focus()
    await user.keyboard('{ArrowRight}')

    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Light' })).toHaveFocus()
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('links to Manage tags', async () => {
    await renderSettings()

    const tags = await screen.findByRole('region', { name: 'Tags' })
    expect(within(tags).getByRole('link', { name: /Manage tags/ })).toHaveAttribute('href', '/tags')
    expect(await within(tags).findByText('0 tags')).toBeInTheDocument()
  })

  it('shows the signed-in Google account with Sign out', async () => {
    const user = userEvent.setup()
    await renderSettings()

    const account = await screen.findByRole('region', { name: 'Google account' })
    expect(within(account).getByText(TEST_SESSION.name)).toBeInTheDocument()
    expect(within(account).getByText(TEST_SESSION.email)).toBeInTheDocument()

    await user.click(within(account).getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('dialog', { name: 'Sign out of Treasury?' })).toBeInTheDocument()
  })
})
