import { afterEach, describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithRouter } from '#/test/render'
import { TEST_SESSION, createFakeServices, servicesWrapper, signIn } from '#/test/services'
import { SessionProvider } from '#/features/auth/SessionProvider'
import { SyncProvider } from '#/features/sync/SyncProvider'
import { LedgerProvider } from '#/lib/db/ledger-context'
import { deleteLedgerDb } from '#/lib/db/ledger-db'
import { SETTINGS_KEY } from '#/lib/settings/device-settings'
import { id } from '#/lib/i18n/messages.id'
import { SettingsScreen } from './SettingsScreen'

function renderSettings() {
  signIn()
  const { services } = createFakeServices()
  return renderWithRouter(
    <SessionProvider>
      <LedgerProvider accountId={TEST_SESSION.accountId}>
        <SyncProvider>
          <SettingsScreen />
        </SyncProvider>
      </LedgerProvider>
    </SessionProvider>,
    { path: '/settings', wrapper: servicesWrapper(services) },
  )
}

afterEach(() => deleteLedgerDb(TEST_SESSION.accountId))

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
    await user.keyboard('{ArrowRight}{Enter}')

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

  it('has a Sync section after the account, saying where the Drive copy lives', async () => {
    await renderSettings()

    const sync = await screen.findByRole('region', { name: 'Sync' })
    expect(within(sync).getByText('My Drive › .treasury › treasury-data.json')).toBeInTheDocument()
    expect(await within(sync).findByText('Everything is in Drive.')).toBeInTheDocument()
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings.indexOf('Sync')).toBe(headings.indexOf('Google account') + 1)
  })

  it('has a Backup section between Sync and Tags, with both exports and Import', async () => {
    await renderSettings()

    const backup = await screen.findByRole('region', { name: 'Backup' })
    expect(within(backup).getByRole('button', { name: /^Export JSON/ })).toBeInTheDocument()
    expect(within(backup).getByRole('button', { name: /^Export CSV/ })).toBeInTheDocument()
    expect(within(backup).getByRole('button', { name: /^Import a backup…/ })).toHaveAttribute('aria-haspopup', 'dialog')
    expect(within(backup).getByText(/Use JSON for a complete backup\./)).toBeInTheDocument()
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings.slice(headings.indexOf('Sync'))).toEqual(['Sync', 'Backup', 'Tags', 'App', 'About'])
  })

  it('has the App section: install and storage status', async () => {
    await renderSettings()

    const app = await screen.findByRole('region', { name: 'App' })
    expect(within(app).getByText('Install Treasury')).toBeInTheDocument()
    expect(await within(app).findByText('Storage')).toBeInTheDocument()
  })

  it('ends with About, linking to the privacy page', async () => {
    await renderSettings()

    const about = await screen.findByRole('region', { name: 'About' })
    expect(within(about).getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy')
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings.slice(-2)).toEqual(['App', 'About'])
  })
})
