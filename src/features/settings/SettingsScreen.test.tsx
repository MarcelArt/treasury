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

  it('switches the palette to a preset and keeps the light/dark setting', async () => {
    const user = userEvent.setup()
    await renderSettings()

    const palette = await screen.findByRole('region', { name: 'Palette' })
    expect(within(palette).getAllByRole('radio')).toHaveLength(26)
    expect(within(palette).getByRole('radio', { name: 'Default (Treasury)' })).toBeChecked()

    await user.click(within(palette).getByRole('radio', { name: 'Catppuccin (Latte · Mocha)' }))

    expect(document.documentElement.dataset.palette).toBe('catppuccin')
    expect(document.getElementById('treasury-palette')).not.toBeNull()
    expect(within(palette).getByRole('radio', { name: 'Catppuccin (Latte · Mocha)' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked()
    expect(localStorage.getItem(SETTINGS_KEY)).toContain('"palette":"catppuccin"')
    expect(screen.queryByRole('group', { name: 'Custom colours' })).not.toBeInTheDocument()
  })

  it('starts Custom from the palette in use and applies an edited colour', async () => {
    const user = userEvent.setup()
    await renderSettings()

    await user.click(await screen.findByRole('radio', { name: 'Gruvbox (Light · Dark)' }))
    await user.click(screen.getByRole('radio', { name: 'Custom (Your colours)' }))

    const editor = screen.getByRole('group', { name: 'Custom colours' })
    expect(within(editor).getByRole('radio', { name: 'Light colours' })).toBeChecked()
    const accent = within(editor).getByRole('textbox', { name: 'Accent, hex code' })
    expect(accent).toHaveValue('#b57614')

    await user.clear(accent)
    await user.type(accent, '#123456')

    expect(document.documentElement.dataset.palette).toBe('custom')
    expect(document.getElementById('treasury-palette')?.textContent).toContain('--primary:#123456')
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).customPalette.light.primary).toBe('#123456')

    await user.click(within(editor).getByRole('radio', { name: 'Dark colours' }))
    expect(within(editor).getByText(/Set the theme to Dark to see these/)).toBeInTheDocument()
    expect(within(editor).getByRole('textbox', { name: 'Accent, hex code' })).toHaveValue('#fabd2f')
  })

  it('reverts a hex field that does not hold a colour', async () => {
    const user = userEvent.setup()
    await renderSettings()

    await user.click(await screen.findByRole('radio', { name: 'Custom (Your colours)' }))
    const text = within(screen.getByRole('group', { name: 'Custom colours' })).getByRole('textbox', { name: 'Text, hex code' })
    const before = (text as HTMLInputElement).value

    await user.clear(text)
    await user.type(text, 'nope{Enter}')

    expect(text).toHaveValue(before)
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
